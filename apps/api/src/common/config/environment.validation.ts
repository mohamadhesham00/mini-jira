interface Environment {
  [key: string]: string | undefined;
}

const requiredVariables = ['DATABASE_URL', 'JWT_SECRET'] as const;

export function validateEnvironment(environment: Environment): Environment {
  const missingVariables = requiredVariables.filter(
    (name) => !environment[name]?.trim(),
  );

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVariables.join(', ')}`,
    );
  }

  const port = Number(environment.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  return environment;
}
