import './loadEnv.js';
import type { CorsOptions } from 'cors';
import swaggerJsdoc from 'swagger-jsdoc';
import { z } from 'zod';

const booleanString = (defaultValue: boolean) =>
  z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (val === undefined || val === '') return defaultValue;
      return val.toLowerCase() === 'true' || val === '1';
    });

const envSchema = z.object({
  // Application & Runtime
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().trim().min(1).default('Clinic OS'),
  APP_VERSION: z.string().trim().min(1).default('0.1.0'),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  API_PREFIX: z.string().trim().startsWith('/').default('/api/v1'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // Frontend & CORS
  WEB_URL: z.string().trim().default('http://localhost:5173'),
  CLINIC_WEB_URL: z.string().trim().default('http://localhost:5173'),
  PATIENT_PORTAL_URL: z.string().trim().default('http://localhost:5175'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:5175'),

  // MongoDB & Replica Set
  MONGODB_URI: z.string().trim().min(1).default('mongodb://localhost:27017/clinic_os'),
  MONGODB_REPLICA_SET: z.string().trim().optional().default(''),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().positive().default(20),
  MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(1).default(5),
  MONGODB_CONNECT_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  MONGODB_SOCKET_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
  MONGODB_MAX_RETRIES: z.coerce.number().int().min(0).default(5),
  MONGODB_RETRY_DELAY_MS: z.coerce.number().int().positive().default(2_000),

  // Redis & BullMQ
  REDIS_URL: z.string().trim().min(1).default('redis://localhost:6379'),
  REDIS_KEY_PREFIX: z.string().default('clinic_os:'),
  REDIS_MAX_RETRIES: z.coerce.number().int().min(0).default(10),
  REDIS_RETRY_DELAY_MS: z.coerce.number().int().positive().default(500),
  BULLMQ_CONCURRENCY: z.coerce.number().int().positive().default(5),

  // Authentication, JWT, Cookies & CSRF
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-access-secret-replace-in-prod-32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-refresh-secret-replace-in-prod-32chars'),
  JWT_PORTAL_SECRET: z
    .string()
    .min(16)
    .default('dev-portal-secret-replace-in-prod-32chars'),
  INSTALLATION_TOKEN: z.string().trim().optional().default(''),
  ACCESS_TOKEN_TTL: z.string().trim().default('15m'),
  REFRESH_TOKEN_TTL: z.string().trim().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(8).max(15).default(12),
  AUTH_MAX_LOGIN_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  AUTH_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  EMAIL_VERIFY_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  COOKIE_SECRET: z.string().min(16).default('dev-cookie-secret-replace-in-prod-32chars'),
  COOKIE_DOMAIN: z.string().trim().optional().default(''),
  COOKIE_SECURE: booleanString(false),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  CSRF_SECRET: z.string().min(16).default('dev-csrf-secret-replace-in-prod-32chars'),
  CSRF_COOKIE_NAME: z.string().trim().default('clinic_os.x-csrf-token'),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),

  // File Uploads & Storage
  UPLOAD_MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(10),
  UPLOAD_LOCAL_DIR: z.string().trim().default('uploads'),
  STORAGE_PROVIDER: z.enum(['local', 's3', 'minio']).default('local'),
  S3_ENDPOINT: z.string().trim().optional().default(''),
  S3_REGION: z.string().trim().default('ap-south-1'),
  S3_BUCKET: z.string().trim().default('clinic-os-documents'),
  S3_ACCESS_KEY_ID: z.string().trim().optional().default(''),
  S3_SECRET_ACCESS_KEY: z.string().trim().optional().default(''),

  // PDF Generation
  PUPPETEER_EXECUTABLE_PATH: z.string().trim().optional().default(''),
  PDF_PAGE_FORMAT: z.enum(['A4', 'A5', 'Letter']).default('A5'),

  // Email (SMTP)
  SMTP_HOST: z.string().trim().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: booleanString(false),
  SMTP_USER: z.string().trim().optional().default(''),
  SMTP_PASS: z.string().trim().optional().default(''),
  EMAIL_FROM_NAME: z.string().trim().default('Clinic OS'),
  EMAIL_FROM_ADDRESS: z.string().trim().default('noreply@clinicos.local'),

  // SMS & WhatsApp
  SMS_PROVIDER: z.string().trim().default('disabled'),
  SMS_API_KEY: z.string().trim().optional().default(''),
  SMS_SENDER_ID: z.string().trim().default('CLNCOS'),
  WHATSAPP_PROVIDER: z.string().trim().default('disabled'),
  WHATSAPP_API_TOKEN: z.string().trim().optional().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().trim().optional().default(''),

  // Billing & Payment Gateways
  PAYMENT_GATEWAY: z.enum(['razorpay', 'stripe', 'disabled']).default('razorpay'),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  STRIPE_SECRET_KEY: z.string().trim().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().trim().optional().default(''),

  // Platform Defaults
  SUPER_ADMIN_EMAIL: z.string().trim().email().default('admin@clinicos.local'),
  SUPER_ADMIN_PASSWORD: z.string().default('ChangeMeBeforeProd!123'),
  DEFAULT_CURRENCY: z.string().trim().default('INR'),
  DEFAULT_TIMEZONE: z.string().trim().default('Asia/Kolkata')
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Invalid environment configuration: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`
  );
}

const raw = parsed.data;
const isProduction = raw.NODE_ENV === 'production';
const isDevelopment = raw.NODE_ENV === 'development';
const isTest = raw.NODE_ENV === 'test';

if (isProduction) {
  const defaultSecrets = [
    raw.JWT_ACCESS_SECRET,
    raw.JWT_REFRESH_SECRET,
    raw.COOKIE_SECRET,
    raw.CSRF_SECRET
  ];
  if (defaultSecrets.some((s) => s.startsWith('dev-') || s.startsWith('replace-with-'))) {
    throw new Error('Production environment requires non-default security secrets');
  }
}

const corsOrigins = raw.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const resolvedLogLevel =
  raw.LOG_LEVEL || (isTest ? 'silent' : isDevelopment ? 'debug' : 'info');

export const env = {
  ...raw,
  LOG_LEVEL: resolvedLogLevel,
  COOKIE_SECURE: isProduction ? true : raw.COOKIE_SECURE,
  corsOrigins
} as const;

export const config = {
  app: {
    nodeEnv: raw.NODE_ENV,
    isProduction,
    isDevelopment,
    isTest,
    name: raw.APP_NAME,
    version: raw.APP_VERSION,
    port: raw.PORT,
    apiPrefix: raw.API_PREFIX,
    trustProxy: raw.TRUST_PROXY,
    logLevel: resolvedLogLevel
  },
  cors: {
    origins: corsOrigins,
    webUrl: raw.WEB_URL,
    clinicWebUrl: raw.CLINIC_WEB_URL,
    patientPortalUrl: raw.PATIENT_PORTAL_URL
  },
  db: {
    uri: raw.MONGODB_URI,
    replicaSet: raw.MONGODB_REPLICA_SET || undefined,
    maxPoolSize: raw.MONGODB_MAX_POOL_SIZE,
    minPoolSize: raw.MONGODB_MIN_POOL_SIZE,
    connectTimeoutMs: raw.MONGODB_CONNECT_TIMEOUT_MS,
    socketTimeoutMs: raw.MONGODB_SOCKET_TIMEOUT_MS,
    maxRetries: raw.MONGODB_MAX_RETRIES,
    retryDelayMs: raw.MONGODB_RETRY_DELAY_MS
  },
  redis: {
    url: raw.REDIS_URL,
    keyPrefix: raw.REDIS_KEY_PREFIX,
    maxRetries: raw.REDIS_MAX_RETRIES,
    retryDelayMs: raw.REDIS_RETRY_DELAY_MS,
    bullmqConcurrency: raw.BULLMQ_CONCURRENCY
  },
  auth: {
    jwtAccessSecret: raw.JWT_ACCESS_SECRET,
    jwtRefreshSecret: raw.JWT_REFRESH_SECRET,
    jwtPortalSecret: raw.JWT_PORTAL_SECRET,
    accessTokenTtl: raw.ACCESS_TOKEN_TTL,
    refreshTokenTtl: raw.REFRESH_TOKEN_TTL,
    refreshTokenTtlMs: 7 * 24 * 60 * 60 * 1000,
    bcryptSaltRounds: raw.BCRYPT_SALT_ROUNDS,
    maxLoginAttempts: raw.AUTH_MAX_LOGIN_ATTEMPTS,
    lockoutMinutes: raw.AUTH_LOCKOUT_MINUTES,
    passwordResetTtlMinutes: raw.PASSWORD_RESET_TTL_MINUTES,
    emailVerifyTtlHours: raw.EMAIL_VERIFY_TTL_HOURS,
    cookieSecret: raw.COOKIE_SECRET,
    cookieDomain: raw.COOKIE_DOMAIN || undefined,
    cookieSecure: isProduction ? true : raw.COOKIE_SECURE,
    cookieSameSite: raw.COOKIE_SAME_SITE,
    csrfSecret: raw.CSRF_SECRET,
    csrfCookieName: raw.CSRF_COOKIE_NAME,
    installationToken: raw.INSTALLATION_TOKEN
  },
  rateLimit: {
    windowMs: raw.RATE_LIMIT_WINDOW_MS,
    maxRequests: raw.RATE_LIMIT_MAX_REQUESTS,
    authWindowMs: raw.AUTH_RATE_LIMIT_WINDOW_MS,
    authMaxRequests: raw.AUTH_RATE_LIMIT_MAX_REQUESTS
  },
  upload: {
    maxFileSizeMb: raw.UPLOAD_MAX_FILE_SIZE_MB,
    localDir: raw.UPLOAD_LOCAL_DIR,
    storageProvider: raw.STORAGE_PROVIDER,
    s3: {
      endpoint: raw.S3_ENDPOINT || undefined,
      region: raw.S3_REGION,
      bucket: raw.S3_BUCKET,
      accessKeyId: raw.S3_ACCESS_KEY_ID || undefined,
      secretAccessKey: raw.S3_SECRET_ACCESS_KEY || undefined
    }
  },
  pdf: {
    puppeteerExecutablePath: raw.PUPPETEER_EXECUTABLE_PATH || undefined,
    pageFormat: raw.PDF_PAGE_FORMAT
  },
  email: {
    host: raw.SMTP_HOST,
    port: raw.SMTP_PORT,
    secure: raw.SMTP_SECURE,
    user: raw.SMTP_USER || undefined,
    pass: raw.SMTP_PASS || undefined,
    fromName: raw.EMAIL_FROM_NAME,
    fromAddress: raw.EMAIL_FROM_ADDRESS
  },
  notifications: {
    smsProvider: raw.SMS_PROVIDER,
    smsApiKey: raw.SMS_API_KEY || undefined,
    smsSenderId: raw.SMS_SENDER_ID,
    whatsappProvider: raw.WHATSAPP_PROVIDER,
    whatsappApiToken: raw.WHATSAPP_API_TOKEN || undefined,
    whatsappPhoneNumberId: raw.WHATSAPP_PHONE_NUMBER_ID || undefined
  },
  billing: {
    paymentGateway: raw.PAYMENT_GATEWAY,
    razorpayKeyId: raw.RAZORPAY_KEY_ID || undefined,
    razorpayKeySecret: raw.RAZORPAY_KEY_SECRET || undefined,
    razorpayWebhookSecret: raw.RAZORPAY_WEBHOOK_SECRET || undefined,
    stripeSecretKey: raw.STRIPE_SECRET_KEY || undefined,
    stripeWebhookSecret: raw.STRIPE_WEBHOOK_SECRET || undefined
  }
} as const;

export type AppConfig = typeof config;

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    const loopbacks=new Set(['localhost','127.0.0.1','[::1]']);
    const localEquivalent=()=>{if(!config.app.isDevelopment||!origin)return false;try{const u=new URL(origin);return loopbacks.has(u.hostname)&&config.cors.origins.some(s=>{try{const allowed=new URL(s);return loopbacks.has(allowed.hostname)&&u.protocol===allowed.protocol&&u.port===allowed.port;}catch{return false;}});}catch{return false;}};
    if (!origin || config.cors.origins.includes(origin) || localEquivalent()) {
      callback(null, true);
      return;
    }
    callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Clinic-Id',
    'X-Tenant-Id',
    'X-XSRF-Token',
    'X-Branch-Id',
    'X-Request-Id',
    'X-CSRF-Token'
  ],
  exposedHeaders: ['X-Request-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After']
};

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: `${config.app.name} API`,
      version: config.app.version,
      description: 'Multi-tenant Clinic Management SaaS API (Clinic OS)'
    },
    servers: [
      {
        url: config.app.apiPrefix,
        description: 'Version 1 API'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    }
  },
  apis: ['./src/modules/**/*.ts']
});
