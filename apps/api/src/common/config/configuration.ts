export interface ApplicationConfiguration {
  port: number;
  corsOrigins: string[];
  jwt: {
    secret: string;
    expiresIn: string;
  };
}

export const configuration = (): ApplicationConfiguration => ({
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwt: {
    secret: process.env.JWT_SECRET ?? '',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  },
});
