# Alfmi.ai IPFS offline splash

The holding page for `alfmi.ai` is a self-contained static site published to IPFS and addressed through a stable IPNS name. It has no runtime dependencies or remote visual assets.

## Build only

```bash
cd offline
npm run ipfs:prepare
```

This creates `offline/dist-ipfs/` with the splash page, favicon, social preview, web app manifest, crawler files, and an `ipfs-version.json` content manifest. The generated directory and `dist-ipfs.cid` are intentionally not committed.

## First publication

On the Kubo host that will own the Alfmir splash IPNS key:

```bash
cd offline
npm run ipfs:publish
```

The script builds the bundle, adds and pins it with CIDv1, creates or reuses the `alfmir-splash` key, publishes the CID through IPNS, and writes the immutable CID to `dist-ipfs.cid`. Record the printed IPNS ID; the private key remains in the selected Kubo repository and must never be committed.

## Production updates

Run the update from the machine and Kubo repository that hold the production `alfmir-splash` private key:

```bash
cd offline
npm run ipfs:update
```

The production splash IPNS ID is `k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd`. `ipfs_update.sh` uses that ID by default and refuses to publish unless `ALFMIR_SPLASH_IPNS_KEY_NAME` resolves to it. `IPFS_BIN`, `IPFS_HOME`, and `IPFS_PATH` select the Kubo installation/repository in the same way as the other Alfmir IPFS scripts. Override `ALFMIR_SPLASH_EXPECTED_IPNS_ID` only if the production identity changes.

## Republishing after the domain change to alfmi.ai

The IPNS identity is independent of the domain. The `alfmir-splash` key and its IPNS ID
(`k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd`) stay the same, so the existing
Kubo repository is still the production publisher. Only the bundle content and the DNS records
change.

1. Publish the rebuilt bundle (the canonical URL, `og:url`, `og:image`, JSON-LD `@id`s, robots
   and sitemap in `dist-ipfs/` now point at `alfmi.ai`):

   ```bash
   cd offline
   npm run ipfs:update
   ```

   If the domain change accidentally lands on a machine without the production key, the script
   aborts on the IPNS ID check instead of publishing from a new identity.

2. Point the new domain at the published content. Add the DNSLink record on `alfmi.ai`:

   ```txt
   _dnslink.alfmi.ai TXT dnslink=/ipfs/<CID printed by ipfs:update>
   ```

   Pinning the APEX/`www` hostname to the NAME instead (`dnslink=/ipns/k2k4r8oz...`) is also
   valid and survives future republications without another DNS edit, but it re-resolves on every
   request. Use the immutable `/ipfs/<CID>` form when you want the record to match
   `ipfs-version.json` for verification.

3. Start (or restart) the redirect server for the new hostname. Set `ALFMIR_SPLASH_IPNS_ID` and
   add a TLS certificate for `alfmi.ai`; the process only serves the certificate it is given:

   ```bash
   ALFMIR_SPLASH_IPNS_ID=k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd \
     HTTPS_SNI_CERTS="alfmi.ai|/etc/letsencrypt/live/alfmi.ai/privkey.pem|/etc/letsencrypt/live/alfmi.ai/fullchain.pem,www.alfmi.ai|/etc/letsencrypt/live/alfmi.ai/privkey.pem|/etc/letsencrypt/live/alfmi.ai/fullchain.pem" \
     node redirect_code_alfe_bot.js
   ```

4. Keep the old domain working during the transition. `alfmir.ai` and `www.alfmir.ai` should keep
   their DNS records and TLS certificate for at least the DNS TTL plus the certificate lifetime
   window, and redirect to the new host. Either leave the redirect server pointed at the splash
   (`ALFMIR_SPLASH_IPNS_ID`, no code change) or set `REDIRECT_TARGET=https://alfmi.ai` for an
   explicit cross-domain redirect. Verify with `curl -sSI https://alfmir.ai/` before retiring the
   old records.

5. Caches to clear after the cutover: the `ipfs-version.json` / CID expectations in your
   monitoring, any CDN or gateway cache for the apex, and the search-engine copies of the old
   canonical URL. The old canonical self-references in cached HTML will be replaced naturally once
   crawlers re-fetch the new bundle.

## Redirect server integration

Start the repository's redirect server with the published IPNS ID:

```bash
ALFMIR_SPLASH_IPNS_ID=k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd node redirect_code_alfe_bot.js
```

When `REDIRECT_TARGET` is not explicitly set, the server sends domain traffic to `https://ipfs.io/ipns/<ID>`. Splash mode intentionally sends every saved/deep link to the IPNS root so the static holding page is always found. `ALFMIR_SPLASH_GATEWAY` can select another trusted gateway, while `REDIRECT_PRESERVE_PATH=true` restores path preservation if the bundle later gains matching routes. An explicit `REDIRECT_TARGET` still takes precedence, so rollback does not require a code change.

## Nginx hosting for both domains

`offline/nginx/` mirrors the production nginx layout on the
Kubo host: the main `nginx.conf` plus two files per domain (`sites-available` and
`sites-enabled`):

- `offline/nginx/nginx.conf` — main config, includes `sites-enabled/*`
- `offline/nginx/sites-available/alfmir.ai` and `offline/nginx/sites-enabled/alfmir.ai` for `alfmir.ai` and `www.alfmir.ai`
- `offline/nginx/sites-available/alfmi.ai` and `offline/nginx/sites-enabled/alfmi.ai` for `alfmi.ai` and `www.alfmi.ai`

Both proxy `/` to the local Kubo gateway at
`http://127.0.0.1:8080/ipns/k2k4r8ozhic6sufyu19143d9m1qnoo8w8xsilwxkxtv140v7itflz2nd/`, so
republishing a new CID with `npm run ipfs:update` reaches both domains without an nginx edit.
Install, certificate, DNS, and verification steps are in `offline/nginx/README.md`.
