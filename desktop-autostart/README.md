# Desktop autostart: KAT Coder and IPFS

Two user units start KAT Coder and the IPFS daemon at boot, each in a named
`screen` session. This matches the laptop setup for Aurora and ProjectView.
Caddy is separate: it already runs as a system unit (`sudo systemctl enable --now caddy`).

| Service | Unit | Screen session | Runs |
| --- | --- | --- | --- |
| KAT Coder | `katcoder.service` | `katcoder` | `~/llama/runcommand.sh` |
| IPFS | `ipfs-daemon.service` | `ipfs` | `ipfs daemon` in `~` |

Files:

- `katcoder.service`
- `ipfs-daemon.service`

## Setup on the desktop

Run as the user that owns `~/llama` and the IPFS repo (not root):

```bash
mkdir -p ~/.config/systemd/user
cp desktop-autostart/katcoder.service desktop-autostart/ipfs-daemon.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now katcoder.service ipfs-daemon.service

# Let user services run at boot without a login session:
sudo loginctl enable-linger "$USER"
```

Check:

```bash
screen -ls
systemctl --user status katcoder ipfs-daemon --no-pager
```

Attach with `screen -r katcoder` or `screen -r ipfs`; detach with Ctrl-a d.

Reboot and check again.

## Before enabling

- Stop any manual `ipfs daemon` or `screen -S katcoder` first, or the repo lock
  or port 8082 conflicts.
- If IPFS Desktop autostarts, disable one of the two daemons.
- `ipfs` must be on the PATH of a login shell (`bash -lc 'command -v ipfs'`).
- `/usr/bin/screen` must exist (`sudo apt install screen`).

## Manage

```bash
systemctl --user restart katcoder
systemctl --user stop ipfs-daemon
journalctl --user -u katcoder -n 50 --no-pager
```

systemd only tracks the `screen` launch, so it will not restart KAT or IPFS if
the process inside the screen session dies. Check with `screen -ls` and restart
with `systemctl --user restart <unit>`.
