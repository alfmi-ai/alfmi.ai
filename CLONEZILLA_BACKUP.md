# Clonezilla Disk Backup / Clone Procedure

Personal runbook for verified disk imaging and cloning using Clonezilla Live,
tested with `clonezilla-live-3.3.3-37-amd64.iso` on Debian 13 (XFCE, host `x1`).


- **Clonezilla backup walkthrough (original discussion)**: <https://lumo.proton.me/u/13/c/56fa9bdd-699e-4a2e-a9e7-a394e81202d1> — Proton Lumo conversation link; it only opens in a browser signed in to a Proton account with access to that conversation and cannot be fetched as a public page.
- **Kat Server Backups Folder (Proton Drive)**: <https://drive.proton.me/u/13/dT4nhvauNfp4II2IMUkNkEYoXMFoAnILhfqfDiWnIxU5VcW_OwNeEs8jRX5dfOaY7G4m6YwIm9FqDBDd1KWgPw==/folder/Dr3wAdoj7D1wo9FFW7ss98y3mD3Xp0CYjGPMd1W_wr1Nvfy19M0x6aTbNP__uUvb-R0VK89RlxGKzj9amMW2Mw==?r=/dT4nhvauNfp4II2IMUkNkEYoXMFoAnILhfqfDiWnIxU5VcW_OwNeEs8jRX5dfOaY7G4m6YwIm9FqDBDd1KWgPw==/folder/RA7IXt2QPjwoeu4ZbANOQw5DIQES0hydtgq3Qtb3ZIuDqlRwoYY1rW_GYiLcUuH-O89gjNb6oVR6c7MlPVd0Kg==> — Proton Drive folder holding the Kat Server backups. Direct folder link; requires a browser signed in to a Proton account with access to the folder and cannot be fetched as a public page.

---

## 1. Download & Verify the Clonezilla ISO

Official source: <https://clonezilla.org/downloads.php>

Grab from the **stable** branch (Debian-based):

- `clonezilla-live-3.3.3-37-amd64.iso`
- `CHECKSUMS.TXT`
- `CHECKSUMS.TXT.gpg`

### Verify the checksum file signature (DRBL project key)

```bash
# Import the signing key by full fingerprint
gpg --keyserver hkps://keys.openpgp.org \
  --recv-keys '54C0 821A 4871 5DAF D61B FCAF 6678 57D0 4559 9AFD'

# NOTE: the fingerprint must be quoted as ONE argument (spaces inside),
# otherwise gpg treats each 4-char group as a separate key ID.

# Verify the checksum file (watch filename case: CHECKSUMS.txt vs .TXT)
gpg --verify CHECKSUMS.TXT.gpg CHECKSUMS.txt
```

Expected output:

```text
gpg: Good signature from "DRBL Project (Diskless Remote Boot in Linux) <drbl@nchc.org.tw>"
Primary key fingerprint: 54C0 821A 4871 5DAF D61B FCAF 6678 57D0 4559 9AFD
```

The "key is not certified with a trusted signature / [unknown]" warning is expected — fetching by exact fingerprint is sufficient verification here.

### Verify the ISO

```bash
md5sum clonezilla-live-3.3.3-37-amd64.iso
cat CHECKSUMS.txt
```

Hash must match the line in the signed checksum file. Verified 2026-11:
`0a5a4a795ce9cfb7059870290bcbc421  clonezilla-live-3.3.3-37-amd64.iso`

## 2. Write the ISO to a USB Stick

```bash
# Identify the stick — verify SIZE and MODEL, this wipes the target
lsblk -o NAME,SIZE,MODEL,MOUNTPOINT

# Unmount any auto-mounted partitions
sudo umount /dev/sdX? 2>/dev/null; sudo umount /dev/sdX 2>/dev/null

# Write (whole device, NO partition number)
sudo dd if=clonezilla-live-3.3.3-37-amd64.iso \
  of=/dev/sdX bs=4M status=progress oflag=direct conv=fsync
sync
```

Sanity check the write (should show `EFI/`, `syslinux/`, `live/`, `.disk/`):

```bash
sudo mount /dev/sdX1 /mnt && ls /mnt && sudo umount /mnt
```

### Boot notes (learned the hard way)

- **F11** one-time boot menu is unreliable on this board — works after a cold boot sometimes, never after a warm reboot. Reliable path: plug in USB → power on → **Delete** key for BIOS → set USB first in boot order → save & exit.
- Try the `UEFI: <stick name>` entry first. If it hangs/errors with secure boot on, disable secure boot — it only matters at boot time, has zero effect on cloning once Clonezilla Live is running.
- If a boot entry misbehaves, try a rear-panel motherboard USB port.

## 3. Mode Selection

Clonezilla's two modes:

- **device-image** — save/restore compressed image FILES to/from a drive. Use for archival backups you can stack, transport (cloud, etc.).
- **device-device** — direct disk-to-disk copy. Use for migrations (old NVMe → new SATA, etc.). Faster path to a bootable copy.

Both: beginner mode is fine. Expert mode only exposes parameters you probably don't need:

- `-fsck-src-part` variants — fsck the source before copying. Skip unless the source is known-bad (for NTFS prefer Windows `chkdsk /f` beforehand).
- `-k0` — recreate partitions at exact source sizes. Conservative default; leftover space on a bigger target stays unallocated (resize later from the guest OS).
- `-k1` — proportional resize to fill a larger target. Convenient but less predictable for Windows system drives.
- `-i 0` — image file NOT split. Default in the tested version; caused the single ~80 GB `.gz` file problem (see §5).
- `-z1p` — gzip level 1 (fast). Level 9 saves only a few percent space.

Do **NOT** skip the restorable check (`-scr`) — that's the "is my backup actually good" verification.

> ⚠️ In both modes the Clonezilla boot stick appears in every disk picker. Identify drives by **size and model**. Picking the boot stick as target destroys your boot media.

## 4. Device-Device Clone (disk → disk)

1. Plug in target drive (USB-SATA adapter hot-plugs fine before or after boot).
2. Boot Clonezilla.
3. `device-device` → `local_dev` (or beginner path).
4. Select source disk → select target disk. Read the final "will be overwritten" warning — last chance to catch a device mix-up.
5. Beginner mode → local disk to local disk → whole disk → confirm.
6. Wait. When done, you're dropped to a shell/menu.

### Inspect the result before rebooting (optional)

```bash
lsblk -f                    # find target partitions by size
mkdir -p /mnt/check
mount -o ro /dev/sdX2 /mnt/check   # READ-ONLY mount
ls /mnt/check              # expect: Windows/, Users/, Program Files/ ...
cd /; umount /mnt/check
```

"Volume is dirty" NTFS mount errors are normal after ntfsclone-style copies — boot Windows and run `chkdsk /f` once if seen.

The real test: swap boot order to the new drive and boot it.

## 5. Device-Image Backup (disk → image file)

### Prepare the destination drive (ext4, one-time)

From the desktop:

```bash
lsblk -o NAME,SIZE,MODEL,MOUNTPOINT    # confirm device letter, THIS WIPES IT
sudo umount /dev/sdX? 2>/dev/null
sudo wipefs -a /dev/sdX
sudo parted /dev/sdX --script mklabel gpt mkpart primary ext4 1MiB 100%
sudo mkfs.ext4 -L backup /dev/sdX1
sudo umount /dev/sdX1 2>/dev/null; sync
```

Size rule of thumb: Clonezilla saves used blocks only (~compressed), so a 200 GB-used source fits on a much smaller target. But the image remembers the ORIGINAL partition layout — restoring later needs a target drive of the original size (2 TB image ⇒ 2 TB restore target).

### In Clonezilla

1. Boot stick (+ destination drive plugged in).
2. `device-image` → `local_dev`.
3. Pick the destination partition (labeled `backup`) as `/home/partimag`.
4. Accept/create the image subfolder.
5. Beginner mode → `savedisk` (whole disk) or `saveparts` (chosen partitions only — smaller image, skips untouched space/partitions).
6. Name the image, e.g. `Desktop-Kat-2p5-2026-11-27-00-img`.
7. Pick the source disk (boot stick will be listed — don't pick it).
8. Compression: `z1p`.
9. Sync NTP time question: answer **No** (irrelevant).
10. Let it run the restorable check at the end. Don't skip it.

### What's inside the image folder (ALL required for restore)

```text
nvme0n1p2.ext4-ptcl-img.gz   <- the actual data (single .gz if -i 0)
clonezilla-img                <- save log; IMG_ID = sha512 of THIS file
Info-img-id.txt               <- IMG_ID, checked automatically on restore
nvme0n1p2-pt.sf, nvme0n1-gpt-1st/-2nd, nvme0n1-mbr, ...  <- partition tables
parts, blkdev.list, blkdev.json, blkid.list, dev-fs.list, fdisk.list
Info-*.txt                    <- hardware metadata (SMART, lshw, etc.)
```

Tested version (3.3.3-37) generates NO separate checksum file for the image data — `IMG_ID` only covers `clonezilla-img` itself. Add your own:

```bash
cd <image-folder>
sha512sum nvme0n1p2.ext4-ptcl-img.gz > my-sha512.txt
```

## 6. Handling the Image Offline (mounting, splitting, cloud upload)

### Remount the backup drive (files are root-owned after Clonezilla)

```bash
lsblk -o NAME,SIZE,LABEL,FSTYPE,MOUNTPOINT
sudo mkdir -p /mnt/backup1126
sudo mount /dev/sdX1 /mnt/backup1126
sudo chown -R syl:syl /mnt/backup1126    # Clonezilla wrote as root
```

### Split for upload (Proton Drive rejects very large single files)

```bash
cd /mnt/backup1126/<image-folder>
split -b 4G nvme0n1p2.ext4-ptcl-img.gz nvme0n1p2.ext4-ptcl-img.gz.
```

Upload: all split parts + `my-sha512.txt` + ALL metadata files listed in §5 (restore needs the whole folder, not just the `.gz`).

### Verify after download (cloud round-trip integrity)

```bash
cat nvme0n1p2.ext4-ptcl-img.gz.* > nvme0n1p2.ext4-ptcl-img.gz
sha512sum -c my-sha512.txt        # must say OK
sha512sum clonezilla-img          # must match IMG_ID from Info-img-id.txt
```

### Storage sizing notes

- ~84 GB used on source → ~35 GB gzip image after compression.
- Proton Drive: free 5 GB / Mail Plus 15 GB quotas — a 35 GB image needs a bigger plan, or use SFTP to a VPS / S3-B2 instead.

## 7. Restoring an Image (later)

Boot Clonezilla → `device-image` → `local_dev` → pick destination partition containing the image folder → beginner → `restoredisk` → pick image folder → pick TARGET disk (overwrite warning, check device name) → go.

Requirements: reassembled original `.gz` filename if it was split, complete metadata folder, target drive ≥ original source size.

## Quick Reference: Full Session Flow (verified 2026-11-27)

1. `gpg`-verify `CHECKSUMS.txt` — ✔ fingerprint `54C0...9AFD`
2. `md5sum` ISO — ✔ matches signed checksums
3. `dd` ISO → USB — ✔ `lsblk`/mount sanity check
4. BIOS (Delete) → USB boot first — ✔ F11 unreliable, skip it
5. `device-device` clone — ✔ old NVMe → new drive
6. ro-mount + inspect clone — ✔ fs visible
7. ext4-format backup drive — ✔ `wipefs` → `parted` → `mkfs.ext4`
8. `device-image` `savedisk`, `z1p` — ✔ ~84 GB used → ~35 GB image, 4.6 min
9. remount backup, `chown` to user — ✔
10. `sha512sum` `.gz` + `split -b 4G` — ✔ ready for upload
