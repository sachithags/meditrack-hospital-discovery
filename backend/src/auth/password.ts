import bcrypt from 'bcryptjs';

const bcryptRounds = 12;

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, bcryptRounds);

export const verifyPassword = (password: string, passwordHash: string): Promise<boolean> =>
  bcrypt.compare(password, passwordHash);

