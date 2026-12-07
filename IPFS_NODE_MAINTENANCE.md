# IPFS node maintenance for pinned Alfmir/Aurora sites

If you run a Kubo/IPFS node to host pinned Alfmir/Aurora websites, configure it to advertise only the content you explicitly pin and periodically remove unpinned cached data. These commands are written for Kubo v0.42.0 and remain safe for normal pinned-site maintenance.

1. Enable pinned-only providing in `~/.ipfs/config` so your node keeps providing your websites while avoiding random cached blocks from other peers. For modern Kubo versions, use the `Provide` section instead of the deprecated `Experimental.StrategicProviding` setting:

   ```json
   "Provide": {
     "Enabled": true,
     "DHT": {
       "Interval": 0
     },
     "Strategy": "pinned"
   }
   ```

   `Provide.Enabled` keeps content providing active so other nodes can find your websites, `Provide.DHT.Interval` set to `0` disables the automatic hourly bulk re-announcement of all blocks to the DHT, and `Provide.Strategy` set to `"pinned"` only advertises content you explicitly pinned, such as the Aurora and Lochner sites.

   Remove any old `Experimental.StrategicProviding` entry from `~/.ipfs/config`; that option is deprecated in Kubo v0.35+ and can prevent the daemon from starting with an unknown config field error.

2. Create the pinned-site cleanup script on your IPFS node after you have the current Aurora CID. You can use the repo copy at [`scripts/ipfs_cleanup_pinned.sh`](scripts/ipfs_cleanup_pinned.sh), or install it into your home directory with:

   ```bash
   cp scripts/ipfs_cleanup_pinned.sh ~/ipfs_cleanup_pinned.sh
   chmod +x ~/ipfs_cleanup_pinned.sh
   ```

   The script keeps the Lochner CID `bafybeihyloksxq5uoo7btuy47x62acpmybcrvrirpyztxazpf743e57lmu` and the Aurora CID you provide, removes all other recursive pins, runs garbage collection, and prints the new repo size. Run it by replacing `<YOUR_AURORA_CID>` with the actual Aurora hash:

   ```bash
   ~/ipfs_cleanup_pinned.sh <YOUR_AURORA_CID>
   ```

   You can also override either trusted CID with environment variables:

   ```bash
   KEEP_LOCHNER="bafy..." KEEP_AURORA="<YOUR_AURORA_CID>" ~/ipfs_cleanup_pinned.sh
   ```

3. Run the main offline garbage-collection pass. Stop Kubo/IPFS Desktop first, then run GC and verify the repo before restarting the daemon:

   ```bash
   # Stop daemon first
   pkill ipfs
   sleep 2

   # Run offline GC; this removes unreferenced blocks
   ipfs repo gc --stream-errors

   # Verify repository integrity after GC
   ipfs repo verify
   ```

4. Check datastore health and actual filesystem usage:

   ```bash
   # View datastore type and settings
   grep -A10 '"Datastore"' ~/.ipfs/config

   # Check actual disk usage on the filesystem
   du -sh ~/.ipfs/
   ```

5. If you need aggressive compaction, do not delete block data manually. Kubo does not provide explicit repair commands in current releases; instead, restart with only temporary network state cleared:

   ```bash
   pkill ipfs

   # Clear only temporary network files; these are safe to regenerate
   rm -rf ~/.ipfs/bitswap/work/* 2>/dev/null
   rm -rf ~/.ipfs/dht 2>/dev/null

   # Restart daemon
   ipfs-daemon &
   ```

   Do **not** delete `~/.ipfs/blocks/` manually. That directory contains your stored IPFS data, including pinned content.

6. For the complete Kubo v0.42.0 cleanup sequence, run these commands exactly, then reopen IPFS Desktop after the reboot if you use it:

   ```bash
   # Step 1: Fully stop IPFS Desktop / Kubo
   pkill ipfs
   sleep 3

   # Step 2: Verify nothing is listening; this should print nothing
   ss -tulpn | grep ipfs

   # Step 3: Run garbage collection
   ipfs repo gc --stream-errors > ~/gc.log 2>&1

   # Step 4: Verify integrity
   ipfs repo verify > ~/verify.log 2>&1

   # Step 5: Flush OS caches
   sync

   # Step 6: Check size
   du -sh ~/.ipfs/
   ipfs repo stat --human

   # Step 7: Optional reboot for guaranteed cleanup
   sudo reboot
   ```

   After rebooting, open IPFS Desktop and run `ipfs repo stat --human` one final time.

7. Add a weekly cleanup cron job to purge untrusted pins and unpinned cached data. Use the same Aurora CID you passed to the script:

   ```bash
   crontab -e
   ```

   Add this line at the bottom of the crontab:

   ```cron
   0 3 * * 0 KEEP_AURORA=<YOUR_AURORA_CID> /home/$USER/ipfs_cleanup_pinned.sh >> /var/log/ipfs-gc.log 2>&1
   ```

   If your script is installed somewhere other than `/home/$USER/ipfs_cleanup_pinned.sh`, update the path in the cron entry. If `ipfs` is not on cron's default `PATH`, run `which ipfs` and add that directory to your crontab `PATH`, or edit the script to call the full `ipfs` path.

8. Understand why repo size can stay high even after GC completes:

   | Cause | Diagnosis | Fix |
   | --- | --- | --- |
   | OS filesystem caching | `du -sh ~/.ipfs/` still shows the old size | Run `sync`, then reboot if needed |
   | DHT cache files | Large `~/.ipfs/dht/` folder | Delete `~/.ipfs/dht/`; it regrows on restart |
   | Blockstore fragmentation | Blocks are released, but size appears unchanged | Run `sync && sudo reboot` |
   | IPFS Desktop background sync | App holds locks and prevents deletion | Close IPFS Desktop completely, then run GC |

   A successful cleanup for a minimal pinned-site node should usually reduce a repo around `350 MB` to roughly `20–50 MB`, leaving only the Lochner site, the current Aurora site if configured, and Kubo overhead. If the repo is still around `350 MB` after rebooting, the repo may have been corrupted during earlier pin removal attempts and may need a full reinitialization.
