# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 0.19.x | Yes |
| Older | No |

Only the latest minor release receives security fixes. Upgrade before reporting.

## Reporting a vulnerability

Do not open a public issue for a security problem.

Report it privately through [GitHub security advisories](https://github.com/thzero/library_server/security/advisories/new). Include:

- the version of `@thzero/library_server` affected
- a description of the problem and its impact
- steps or code to reproduce it

You should get an acknowledgment within 7 days. Once a fix is released the advisory is published with credit to the reporter, unless you ask otherwise.

## Deployment notes

- Route permissions come from configuration. Review role and claim assignments before deploying.
- The client logger endpoint accepts anonymous writes unless `auth.logger.external.required` is `true`. Set it for production.
- Admin search services accept the request body as-is unless the subclass supplies `_validationSearchSchema`. Always supply one. The Mongo repository limits results and sort keys; see `_searchLimit` and `_searchSortKeys`.
- `/users/update` takes the profile (name, email, picture) from the auth service's `getUser`, never from the request body.
