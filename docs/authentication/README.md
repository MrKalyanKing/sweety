# Authentication

There is one login screen for both roles. Registration always creates a patient; it does not accept a role from the request body. The seed provisions a doctor for the demo.

## How it works

1. React sends the credentials to the authentication service via the shared Axios instance.
2. Express validates the fields. Passwords are hashed using bcrypt (cost 12); a wrong email or password returns the same error.
3. A successful login returns the user identity and an access JWT valid for 15 minutes. The refresh JWT is stored in a scoped HttpOnly cookie and expires after seven days.
4. The client keeps the access token in memory. On expiry, concurrent requests in the same tab share one refresh request. The server rotates the refresh token using one conditional database update against its stored hash. A repeated refresh using the old token fails.
5. Logout revokes the refresh session and clears the cookie. A previously issued access token remains usable until its expiry.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a patient with name, email and password |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/refresh` | Rotate the refresh credential |
| POST | `/api/auth/logout` | Revoke the session |
| GET | `/api/auth/me` | Read the current user |

Send a Bearer access token on protected requests. Cookie-based authentication requests require credentials and must pass the configured origin check.

## Code to look at

- [Authentication UI](../../client/src/features/authentication): form, validation and API service.
- [AuthProvider](../../client/src/app/providers/AuthProvider.tsx) and [Axios](../../client/src/lib/axios.ts): session and refresh handling.
- [Authentication module](../../server/src/modules/authentication) and [role middleware](../../server/src/middleware/authenticate.ts): server validation, JWTs and session persistence.

The client route guard sends a patient to `/readings` and a doctor to `/doctor`. This is for navigation only; role checks also run on the API. Two tabs can race on refresh because cookies are shared and the single-flight promise is not. HTTPS and stricter deployment controls are needed outside local development.

See [database and security](../database/README.md) and the [test matrix](../TEST_CASES.md).

![Login screen, desktop viewport](../screenshots/01-login.png)
