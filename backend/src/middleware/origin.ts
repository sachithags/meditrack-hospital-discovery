export const configuredOrigins = (): Set<string> => {
  const origins = new Set(
    (process.env.CLIENT_URL ?? '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );
  if (process.env.NODE_ENV !== 'production') origins.add('http://localhost:3000');
  return origins;
};

export const isAllowedOrigin = (origin: string): boolean => configuredOrigins().has(origin.replace(/\/+$/, ''));

