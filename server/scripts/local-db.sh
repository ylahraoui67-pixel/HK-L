#!/bin/sh
# Private PostgreSQL cluster for HK-L development: data in server/.data/pg, port 54329,
# trust authentication for the local "hkl" role only over the loopback interface.
# It never touches another PostgreSQL installation.
set -eu
cd "$(dirname "$0")/.."
DATA=.data/pg
PORT=${HKL_PG_PORT:-54329}
case "${1:-start}" in
  start)
    if [ ! -f "$DATA/PG_VERSION" ]; then
      mkdir -p .data
      initdb -D "$DATA" -U hkl --auth=trust --no-instructions >/dev/null
      echo "listen_addresses = '127.0.0.1'" >> "$DATA/postgresql.conf"
      echo "unix_socket_directories = ''" >> "$DATA/postgresql.conf"
    fi
    if ! pg_ctl -D "$DATA" status >/dev/null 2>&1; then
      pg_ctl -D "$DATA" -o "-p $PORT" -l .data/pg.log -w start >/dev/null
    fi
    createdb -h 127.0.0.1 -p "$PORT" -U hkl hkl 2>/dev/null || true
    # The service role: no superuser and no BYPASSRLS, so row-level security applies.
    psql -h 127.0.0.1 -p "$PORT" -U hkl -d hkl -qtAc \
      "do \$\$ begin if not exists (select 1 from pg_roles where rolname = 'hkl_app') then create role hkl_app login nosuperuser nobypassrls; end if; end \$\$;" >/dev/null
    echo "PostgreSQL ready on 127.0.0.1:$PORT (database hkl)"
    ;;
  stop)
    pg_ctl -D "$DATA" -m fast stop >/dev/null 2>&1 || true
    echo "PostgreSQL stopped"
    ;;
  reset)
    pg_ctl -D "$DATA" -m fast stop >/dev/null 2>&1 || true
    rm -rf "$DATA" .data/pg.log
    echo "Local database removed. Run npm run db:start to recreate it."
    ;;
  *) echo "usage: local-db.sh start|stop|reset" >&2; exit 2 ;;
esac
