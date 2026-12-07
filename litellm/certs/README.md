# Upstream CA certificates

Drop CA certificates for upstreams that use self-signed TLS here. The directory
is mounted into the LiteLLM container at `/app/certs` (see `docker-compose.yml`).

KAT servers run `llama-server` behind Caddy with a self-signed root CA. Copy the
Caddy root (not the leaf or intermediate) and build a bundle that also contains
the public roots, then point Python at it from `/opt/litellm/.env`:

```bash
# On the host that runs Caddy:
sudo install -o "$USER" -g "$(id -gn)" -m 0644 \
  /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
  /opt/litellm/certs/caddy-kat-root.crt

# Build a bundle so public upstreams (OpenRouter) keep working:
cat /etc/ssl/certs/ca-certificates.crt /opt/litellm/certs/caddy-kat-root.crt \
  > /opt/litellm/certs/bundle.pem
```

```dotenv
# /opt/litellm/.env
SSL_CERT_FILE=/app/certs/bundle.pem
REQUESTS_CA_BUNDLE=/app/certs/bundle.pem
```

`SSL_CERT_FILE` replaces the default trust store instead of extending it, which
is why the bundle includes the system roots. Both variables must point at
paths *inside* the container, not on the host.

Do not commit certificates to this repository.

## Note on this LiteLLM build

The per-model `ssl_verify` setting is not applied to the `openai/` provider.
Trust has to come from `SSL_CERT_FILE`, and `DISABLE_AIOHTTP_TRANSPORT=True` must
be set so the httpx transport uses it. The CA route has not been tested end to
end on the VPS yet. `SSL_VERIFY=False` is the temporary alternative.
