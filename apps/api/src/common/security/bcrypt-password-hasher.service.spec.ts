import { BcryptPasswordHasher } from './bcrypt-password-hasher.service';

describe('BcryptPasswordHasher', () => {
  const passwordHasher = new BcryptPasswordHasher();

  it('hashes and verifies a password', async () => {
    const hash = await passwordHasher.hash('StrongPass1');

    expect(hash).not.toBe('StrongPass1');
    await expect(passwordHasher.verify('StrongPass1', hash)).resolves.toBe(
      true,
    );
    await expect(passwordHasher.verify('WrongPass1', hash)).resolves.toBe(
      false,
    );
  });

  it('performs a dummy comparison when no stored hash exists', async () => {
    await expect(passwordHasher.verify('StrongPass1', undefined)).resolves.toBe(
      false,
    );
  });
});
