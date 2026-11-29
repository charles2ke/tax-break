import cookieParser from 'cookie-parser';
import cors from 'cors';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import lusca from 'lusca';
import {
  calculateAdvanceTax,
  calculateInternationalTax,
  compareCountryTaxes,
  compareRegimes,
  getLatestAssessmentYear,
  listAssessmentYears,
  recommendItrForm,
} from '@tax-break/tax-engine';
import { attachUser } from './auth/middleware';
import { getEffectiveConfig, isKnownAssessmentYear } from './db/configRepository';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { integrationsRouter } from './routes/integrations';
import { taxReturnsRouter } from './routes/taxReturns';
import { getFxRatesProvider } from './services/fxRates';
import {
  ValidationError,
  validateAdvanceTaxInput,
  validateCountryTaxComparisonInput,
  validateInternationalTaxCalculationInput,
  validateItrRecommenderInput,
  validateTaxCalculationInput,
} from './validation';

const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:5173'];
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

function getAllowedOrigins(): string[] {
  const configured = process.env.CORS_ALLOWED_ORIGINS;
  if (!configured) return DEFAULT_ALLOWED_ORIGINS;
  return configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Lightweight defense-in-depth CSRF mitigation: reject state-changing requests (non-GET/HEAD/
 * OPTIONS) whose Origin (or Referer, as a fallback for clients that omit Origin) header is not
 * one of the explicitly allowed origins. This complements the token-based CSRF protection below.
 */
function csrfOriginCheck(allowedOrigins: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = req.get('origin') ?? req.get('referer');
    if (!origin) return next();
    const isAllowed = allowedOrigins.some((allowed) => origin === allowed || origin.startsWith(`${allowed}/`));
    if (!isAllowed) {
      return res.status(403).json({ error: 'Request origin is not allowed' });
    }
    return next();
  };
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured) return configured;
  if (isProduction()) {
    throw new Error('SESSION_SECRET environment variable must be set in production');
  }
  // eslint-disable-next-line no-console
  console.warn(
    'SESSION_SECRET is not set. Using a random development secret; CSRF tokens will be ' +
      'invalidated on every server restart. Set SESSION_SECRET in production.',
  );
  return crypto.randomBytes(32).toString('hex');
}

const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

const INTEGRATION_ERROR_NAMES = new Set(['EFilingError', 'OAuthError', 'MailError']);

function isIntegrationError(err: Error): err is Error & { status: number } {
  const status = (err as { status?: unknown }).status;
  return INTEGRATION_ERROR_NAMES.has(err.name) && typeof status === 'number';
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(csrfOriginCheck(allowedOrigins));
  // Session is used solely to store the CSRF token secret (double-submit cookie pattern via
  // lusca); it does not carry authentication state, which continues to use the JWT cookie.
  app.use(
    session({
      secret: getSessionSecret(),
      resave: false,
      saveUninitialized: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction(),
      },
    }),
  );
  app.use(
    lusca.csrf({
      header: 'x-csrf-token',
      cookie: { name: 'tax_break_csrf', options: { httpOnly: false, sameSite: 'lax', secure: isProduction() } },
    }),
  );
  app.use(globalRateLimiter);
  app.use(attachUser);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/config/:assessmentYear', (req: Request, res: Response) => {
    const { assessmentYear } = req.params;
    if (!isKnownAssessmentYear(assessmentYear)) {
      return res.status(404).json({
        error: `Unknown assessment year: ${assessmentYear}. Supported: ${listAssessmentYears().join(', ')}`,
      });
    }
    const config = getEffectiveConfig(assessmentYear);
    return res.json(config);
  });

  app.post('/api/calculate', (req: Request, res: Response) => {
    if (req.body?.country && req.body.country !== 'india') {
      return res.json(
        calculateInternationalTax(validateInternationalTaxCalculationInput(req.body)),
      );
    }
    const input = validateTaxCalculationInput(req.body);
    const configOverride = isKnownAssessmentYear(input.assessmentYear)
      ? getEffectiveConfig(input.assessmentYear)
      : undefined;
    const result = compareRegimes(input, configOverride);
    return res.json(result);
  });

  // Rate limited like the integrations because the exchange rates may come from the ECB feed.
  app.post(
    '/api/compare-countries',
    apiRateLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCountryTaxComparisonInput(req.body);
        const exchangeRates = await getFxRatesProvider().getRates();
        const result = compareCountryTaxes(
          { ...input, exchangeRates },
          getEffectiveConfig(getLatestAssessmentYear()),
        );
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  app.post('/api/advance-tax', (req: Request, res: Response) => {
    const input = validateAdvanceTaxInput(req.body);
    const result = calculateAdvanceTax(
      input.totalTaxLiability,
      input.taxAlreadyPaid,
      input.assessmentYear,
    );
    return res.json(result);
  });

  app.post('/api/itr-recommendation', (req: Request, res: Response) => {
    const input = validateItrRecommenderInput(req.body);
    const result = recommendItrForm(input);
    return res.json(result);
  });

  app.use('/api/auth', authRateLimiter, authRouter);
  app.use('/api/tax-returns', apiRateLimiter, taxReturnsRouter);
  app.use('/api/admin', apiRateLimiter, adminRouter);
  app.use('/api/integrations', apiRateLimiter, integrationsRouter);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message === 'CSRF token missing' || err.message === 'CSRF token mismatch') {
      return res.status(403).json({ error: err.message });
    }
    // Integration failures (e-filing, OAuth, email) carry their own HTTP status and a message
    // that is safe to surface; their underlying responses are never echoed back.
    if (isIntegrationError(err)) {
      return res.status(err.status).json({ error: err.message });
    }
    // eslint-disable-next-line no-console
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

