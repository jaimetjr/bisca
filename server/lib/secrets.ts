const MIN_LENGTH = 16;

/**
 * Reads an HMAC secret from the environment. Dashboards store whatever is
 * pasted, so a value can be long enough and still not be a secret — production
 * once held the generator command itself instead of its output. Random secrets
 * never contain whitespace, so any value that does is rejected.
 */
export function readSecret(name: string, value: string | undefined): string {
  if (!value || value.length < MIN_LENGTH || /\s/.test(value)) {
    throw new Error(
      `${name} must be a random string of at least ${MIN_LENGTH} characters with no spaces ` +
        `(paste the output of the generate command, not the command)`,
    );
  }
  return value;
}

/** Checks every secret up front, so a bad one stops the boot instead of the first login. */
export function assertSecretsConfigured(): void {
  readSecret('JWT_SECRET', process.env.JWT_SECRET);
  readSecret('RECONNECT_TOKEN_SECRET', process.env.RECONNECT_TOKEN_SECRET);
}
