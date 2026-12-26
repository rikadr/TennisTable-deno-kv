# Setup:

## Need env file with some variables

`cp .env.example .env`

The server uses local SQLite databases, one file for each tenant in `./data`,
unless `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set. With those set it uses
Supabase Postgres.

`/t/:slug/...` serves the tenant with that slug. The local tenants are `local` and
`guest`. The local platform admin is `admin` with the password `admin`.

# Start server in dev mode

`deno task dev`

# Run the tests

`deno task test`

# Other: Start REPL if you wan to try out db stuff with repl

`deno repl -A`
