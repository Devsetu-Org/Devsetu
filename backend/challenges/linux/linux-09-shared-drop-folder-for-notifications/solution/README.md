Plain `rwx` modes have three limits for shared folders: new files get the creator's own group (setgid fixes that), anyone who can write the directory can delete anyone's file (sticky fixes that), and there is only one group slot for outsiders (ACLs fix that).

## Group ownership and special bits

```bash
sudo chgrp notify /srv/notifications/outbox
sudo chmod 3770 /srv/notifications/outbox
ls -ld /srv/notifications/outbox
```

The leading `3` is `2` (setgid) plus `1` (sticky). In `ls`, an `s` in the group slot means setgid, and a `T`/`t` in the others slot means sticky.

## ACL for the auditor

```bash
sudo setfacl -m u:auditor:rx /srv/notifications/outbox
sudo setfacl -d -m u:auditor:rx /srv/notifications/outbox
getfacl /srv/notifications/outbox
```

## Prove it

```bash
sudo -u payment-bot sh -c 'echo paid > /srv/notifications/outbox/receipt'
ls -l /srv/notifications/outbox/receipt
sudo -u order-bot cat /srv/notifications/outbox/receipt
sudo -u order-bot rm /srv/notifications/outbox/receipt
sudo -u order-bot sh -c 'echo placed > /srv/notifications/outbox/confirm'
sudo -u auditor cat /srv/notifications/outbox/receipt
sudo -u auditor touch /srv/notifications/outbox/a1
```

Then **Submit**.
