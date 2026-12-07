# Nginx configs for the offline splash

This directory mirrors the production nginx layout on the Kubo host: the main
`nginx.conf` plus two files per domain (`sites-available` and `sites-enabled`).

| Repo path | Host path |
| --- | --- |
| `offline/nginx/nginx.conf` | `/etc/nginx/nginx.conf` |
| `offline/nginx/sites-available/alfmir.ai` | `/etc/nginx/sites-available/alfmir.ai` |
| `offline/nginx/sites-enabled/alfmir.ai` | `/etc/nginx/sites-enabled/alfmir.ai` |
| `offline/nginx/sites-available/alfmi.ai` | `/etc/nginx/sites-available/alfmi.ai` |
| `offline/nginx/sites-enabled/alfmi.ai` | `/etc/nginx/sites-enabled/alfmi.ai` |

`offline/nginx/nginx.conf` is the domain-agnostic main config. It ends with:

```nginx
include /etc/nginx/conf.d/*.conf;
include /etc/nginx/sites-enabled/*;
```

so both domains are loaded through `sites-enabled` and no domain is listed in
`nginx.conf` itself.

For each domain, the `sites-enabled` file has the same content as the
`sites-available` file. Update both in the same change; on the host the
`sites-enabled` entry may be a symlink to `sites-available` instead of a copy.
The configs assume:

- Kubo is running on the same host with its gateway on `127.0.0.1:8080`.
- The splash is published at
  `/ipns/k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd`
  (see `offline/ipfs_update.sh`).
- Certificates live in `/etc/letsencrypt/live/<domain>/`.

## Install

Run from the repository root on the Kubo host:

```bash
sudo install -m 0644 offline/nginx/nginx.conf /etc/nginx/nginx.conf
sudo install -m 0644 offline/nginx/sites-available/alfmir.ai /etc/nginx/sites-available/alfmir.ai
sudo install -m 0644 offline/nginx/sites-enabled/alfmir.ai /etc/nginx/sites-enabled/alfmir.ai
sudo install -m 0644 offline/nginx/sites-available/alfmi.ai /etc/nginx/sites-available/alfmi.ai
sudo install -m 0644 offline/nginx/sites-enabled/alfmi.ai /etc/nginx/sites-enabled/alfmi.ai
```

Issue the certificates before enabling the TLS server blocks, or certbot cannot
validate the HTTP challenge once `return 301` is active:

```bash
sudo certbot --nginx -d alfmir.ai -d www.alfmir.ai
sudo certbot --nginx -d alfmi.ai -d www.alfmi.ai
sudo nginx -t && sudo systemctl reload nginx
```

If a certificate is still missing, install only the port-80 catch-all part of
the config first, run `certbot certonly --nginx -d <host>`, then reload the full
file.

Keep the two files per domain in sync after any edit:

```bash
cp -p offline/nginx/sites-available/alfmir.ai offline/nginx/sites-enabled/alfmir.ai
cp -p offline/nginx/sites-available/alfmi.ai offline/nginx/sites-enabled/alfmi.ai
```

## DNS

Each domain needs A/AAAA records for the apex and `www`, plus either:

- an nginx proxy to the local IPNS path (what these configs do), or
- a DNSLink record if Kubo is configured as a DNSLink gateway instead:

  ```txt
  _dnslink.alfmi.ai TXT dnslink=/ipns/k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd
  ```

Do not mix both approaches on the same host. The proxied-path form is what the
redirect server (`redirect_code_alfe_bot.js`) and these configs expect.

## Verify

```bash
curl -sSI https://alfmir.ai/ | head -n 1
curl -sSI https://alfmi.ai/ | head -n 1
curl -sS https://alfmi.ai/ipfs-version.json | head -n 20
curl -sS http://127.0.0.1:8080/ipns/k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd/ -o /dev/null -w '%{http_code}\n'
```

`ipfs-version.json` should match the bundle published by `npm run ipfs:update`.
The immutable CID is written to `offline/dist-ipfs.cid` and is not committed.

## Republishing

No nginx change is needed for a new bundle. Publish from the machine that holds
the `alfmir-splash` private key:

```bash
cd offline
npm run ipfs:update
```

IPNS re-resolution is what propagates the new CID to both domains.
