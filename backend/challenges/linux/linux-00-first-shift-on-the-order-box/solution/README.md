# Solution — First Shift on the Host

You are logged in as **`learner`** on a real Ubuntu **host** that runs **order-svc**. Orient yourself, then record answers in the **Investigation** tab before Submit.

Work as `learner` the whole time. Do **not** use `sudo`. Values differ every session — use your machine, not sample numbers below.

## 1. Bearings

```bash
whoami
hostname
pwd
```

Investigation **bearings**: `learner, ip-10-42-3-18.ap-south-1.compute.devsetu, /home/learner` (spaces after commas optional).

## 2. Release version

```bash
ls -la /opt/order-svc
cat /opt/order-svc/.release
```

## 3. Port

```bash
grep port /etc/order-svc/app.conf
```

Digits only in Investigation.

## 4. Biggest log

```bash
ls -S /var/log/order-svc | head -1
```

File name only.

## 5. Investigation → Submit

Fill every Investigation page, then **Submit**. The grader checks answers against the live machine.
