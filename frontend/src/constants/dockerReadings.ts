/** Docker track readings (blogs) interleaved with labs. Same shape as the Kubernetes readings. */

import { PLAY_DOMAINS } from './playCatalog';
import type { K8sReading, K8sTrackItem } from './k8sReadings';

export const DOCKER_LABS_PATH = '/track/devops-engineer/docker';
export const DOCKER_READINGS_BASE = `${DOCKER_LABS_PATH}/read`;

export function dockerReadingPath(slug: string): string {
  return `${DOCKER_READINGS_BASE}/${slug}`;
}

export const DOCKER_READINGS: K8sReading[] = [
  {
    id: 'what-a-container-really-is',
    slug: 'what-a-container-really-is',
    trackId: 'B0',
    eyebrow: '',
    title: 'What a Container Really Is',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-00-first-container-on-the-order-box',
    lede:
      'You already know how Linux runs a program: a process with a PID, some files, a user, a port. A **container** is still exactly that, a process on a Linux host, with one twist: the kernel gives it its own private view of the machine. This post builds the idea up from the problem it solves, then follows one `docker run` all the way to a running process.',
    sections: [
      {
        id: 'an-app-is-more-than-code',
        title: 'An app is more than its code',
        body: [
          'Take a small web API. The code is a few files, but the code alone does not run. It needs a language runtime of a particular version, a set of libraries pinned to versions that work together, a few system packages, a config file, and the right folders in the right places. The app is really the **whole stack**: code plus everything underneath it.',
          'The traditional way to deploy is to assemble that stack by hand on each machine: install the runtime, install the libraries, copy the code, edit the config. It is still how many long-lived services run, and on one server that rarely changes, it is fine.',
          'Trouble starts when the same app has to exist in more than one place. Your laptop got a newer runtime last month. Staging has a library someone upgraded to fix a different app. Production has a config line edited at 2 a.m. and never written down. Each machine was built separately, so each one **drifts** a little, and the app behaves differently on each.',
        ],
        figure: {
          animation: 'docker-drift-vs-image',
          imageAlt:
            'Left: three machines each assemble the app stack by hand, and a different layer drifts on each. Right: the stack is packed once into an image and the same image lands on all three machines.',
          caption:
            'Figure 0.1 — Hand-built machines drift one layer at a time. Packing the whole stack once means every machine runs the same bytes.',
        },
        after: [
          'The fix is to stop rebuilding the stack on every machine. Build it **once**, freeze it into a single artifact, and ship that artifact everywhere. Then you need a way to run that frozen stack on a host without it clashing with whatever else lives there. Those two pieces are the **image** and the **container**.',
        ],
      },
      {
        id: 'a-container-is-a-process',
        title: 'A container is a process with its own view',
        body: [
          'Containers might seem similar to a tiny computer. They are not. Run `ps` on a host where containers are running and your containerised app shows up in the process list next to `sshd` and `cron`, with an ordinary PID, sharing the same kernel as everything else.',
          'What makes it a container is what that process is **allowed to see**. When container hosting software (Docker) starts it, the Linux kernel hands the process a private view of a few things that are normally shared by the whole machine:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Files:** Its `/` is the filesystem from the image, not the host’s disk. It cannot see `/home` or `/etc` on the host.',
          '**b. Network:** It gets its own network interface, its own IP and its own ports. Two containers can both listen on port 8000 without fighting.',
          '**c. Processes:** It sees only itself and its children. Inside, your app is **PID 1**; on the host it is PID 48213 or similar.',
          '**d. Limits:** It can be capped at, say, 512 MB of memory and one CPU, so it cannot starve its neighbours.',
        ],
        figure: {
          animation: 'docker-container-process',
          imageAlt:
            'A Linux host process list with sshd, cron and my-api. A fence draws around my-api, and a side panel lights up what my-api sees: its own root filesystem, its own network, itself as PID 1, and memory and CPU limits.',
          caption:
            'Figure 0.2 — Same kernel, same process list on the host. The fence is only around what the process can see and use.',
        },
        after: [
          'The kernel features behind this are called **namespaces** (each one gives a private view: mount, network, PID, hostname, users) and **cgroups** (which meter and limit CPU, memory and I/O). You will rarely touch them directly. Container hosting software (Docker) sets them up for you every time it starts a container.',
        ],
        callout: {
          kind: 'idea',
          title: 'A container lives as long as its main process',
          body: [
            'Because a container is a process, it starts, runs and exits like one. When the main process exits, the container stops, whether the app finished its job or crashed. Most beginner surprises ("my container exited immediately") come straight from this.',
          ],
        },
      },
      {
        id: 'image-and-container',
        title: 'Image and container',
        body: [
          'An **image** is the app packed once, so every machine runs the same bytes. Take the small web API from the start of this post. Built by hand, the laptop has Python 3.13, staging has a library someone upgraded, and production has a config line edited at 2 a.m. **Figure 0.1** shows the other way: those four layers (the app, Python 3.12, the locked libraries, and config v1) frozen into `my-api:v1.4` and dropped onto Laptop, Staging, and Prod. That frozen stack is read-only. It also carries a little metadata: the command to run, environment variables, and the port the app uses. After the build, none of it changes.',
          'A **container** is one run of that image. Container hosting software (Docker) lays a thin **writable layer** on the read-only image for anything the process writes, wraps the process in the private view from the previous section, and starts the default command. **Figure 0.2** is `my-api` actually running: on the host it is an ordinary process next to `sshd` and `cron`, and the fence is only around the files, network, processes, and limits it can see. Start `my-api:v1.4` three times and you get three containers. They share the image’s read-only layers. Each one has its own writable layer and its own process.',
          'Java and C++ already teach this split. A **class** is the definition, written once (`class MyApi` in either language). An **instance** is one live object made from it (`new MyApi()`). The image is the class. A container is an instance. Delete a container and only its writable layer goes with it, the way deleting an object drops that object’s state. The image stays, ready for the next run, the same way the class stays after you delete an object.',
        ],
        table: {
          headers: ['', 'Image', 'Container'],
          rows: [
            ['What it is', 'Read-only filesystem + default settings', 'Image + writable layer + a running process'],
            ['Changes?', 'Never, once built', 'Writes go to its own writable layer'],
            ['How many', 'One per version', 'As many as you start'],
            ['Lives where', 'In a registry and in the host’s local image store', 'On one host, managed by the engine'],
          ],
        },
        subsections: [
          {
            id: 'names-and-tags',
            title: 'How images are named',
            body: [
              'Images are stored in **registries** and named like `registry.example.com/team/my-api:v4.2.0`: registry host, a namespace, a repository, and a **tag** after the colon. Leave out the host and Docker assumes Docker Hub, so `alpine:3.20` is shorthand for `docker.io/library/alpine:3.20`.',
              'A tag is just a label the publisher chose, and it can be moved to point at a new build. `latest` is only the default tag name; it does not mean newest. Pin a real version so the same command gives the same image next month.',
            ],
          },
        ],
      },
      {
        id: 'not-a-virtual-machine',
        title: 'Why this is not a virtual machine',
        body: [
          'A **virtual machine** solves a similar problem in a heavier way. A [hypervisor](https://en.wikipedia.org/wiki/Hypervisor) pretends to be hardware, and each VM boots its **own operating system**, kernel included, on top of it. Five VMs means five kernels, five boot sequences and five sets of OS memory before any app runs.',
          'Containers skip that layer. There is one kernel, the host’s, and each container is a fenced process on it. Starting one is about as fast as starting the program itself, and you can fit far more of them on the same machine.',
        ],
        figure: {
          animation: 'docker-vm-vs-container',
          imageAlt:
            'Left: VMs each carry a guest OS and kernel on a hypervisor and take a long time to boot. Right: containers share the host kernel and start almost instantly.',
          caption:
            'Figure 0.3 — A VM boots a whole operating system; a container just starts a process on the kernel that is already running.',
        },
        tableAfter: {
          headers: ['', 'Virtual machine', 'Container'],
          rows: [
            ['Kernel', 'Its own guest kernel', 'Shares the host kernel'],
            ['Start time', 'Tens of seconds (OS boot)', 'Well under a second (process start)'],
            ['Size', 'Gigabytes (a full OS)', 'Megabytes (only what the app needs)'],
            ['Isolation', 'Strong: separate kernel', 'Good, but one kernel bug affects all containers'],
          ],
        },
      },
      {
        id: 'what-docker-run-does',
        title: 'What happens when you type docker run',
        body: [
          'Docker is not one program. The **`docker`** command you type is a command-line tool for talking to the Docker engine. It is a **client**: it does no container work itself. It sends your request over a local socket to the **engine**, a background service called **`dockerd`**, which does the real work with help from lower-level pieces (`containerd` and `runc`).',
          'Follow one command through the machine. You type `docker run -d --name web my-api:v4.2.0`. The client turns that into an API call to the engine. The engine checks its local image store; if `my-api:v4.2.0` is missing, it pulls the layers it does not already have from the **registry**. Then it creates the container: writable layer, namespaces, cgroup limits. Finally it starts the image’s default command as the container’s main process, and the client prints the new container’s ID.',
        ],
        figure: {
          animation: 'docker-run-under-the-hood',
          imageAlt:
            'A terminal runs docker run. Beside it, four steps light up in order: the client calls the engine over the socket, the engine pulls missing layers from the registry, it creates the container with a writable layer and limits, and it starts the main process as PID 1.',
          caption:
            'Figure 0.4 — One command, four stops: client, engine, registry if the image is missing, then a fenced process on the host.',
        },
        code: {
          language: 'bash',
          code: `docker version                          # two halves: Client and Server (the engine)
docker run --rm alpine:3.20 echo hello  # pull if needed, run one process, exit, clean up
docker ps -a                            # containers this engine knows about`,
        },
        after: [
          'You can see the split on any machine with Docker. `docker version` prints a **Client** section and a **Server** section: two separate programs that can even run on different machines. Every `docker` command you learn from here on is the client asking the engine to do something.',
        ],
        callout: {
          kind: 'warn',
          title: 'The Docker socket is root',
          body: [
            'The engine runs as root, and anyone who can talk to its socket (`/var/run/docker.sock`) can ask it to start a container that mounts the host’s `/` and changes anything. Being in the `docker` group is effectively root on that machine, so treat socket access with the same care as `sudo`.',
          ],
        },
      },
      {
        id: 'docker-and-the-container-world',
        title: 'Docker and the wider container world',
        body: [
          'The kernel features under containers existed for years before Docker. What Docker added in 2013 was the packaging: a simple image format, a build recipe, a registry to share images, and one command to run them. That made containers ordinary.',
          'The image and runtime formats were later standardised by the **Open Container Initiative (OCI)**, so an image built with Docker runs under other tools too. Today the same images are run by CI pipelines, cloud services and Kubernetes clusters, often without Docker itself in the picture.',
        ],
        table: {
          headers: ['Tool', 'Where you meet it'],
          rows: [
            ['Docker', 'Developer machines and single servers: build, run, share images'],
            ['containerd', 'The runtime underneath Docker, and directly under most Kubernetes nodes'],
            ['Podman', 'A Docker-compatible CLI with no central daemon; can run rootless'],
            ['CRI-O', 'A minimal runtime built only for Kubernetes'],
          ],
        },
        after: [
          'Learn the ideas here with Docker and they carry over: images, containers, layers, registries and tags mean the same thing everywhere.',
        ],
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'You now have the map: an image is a frozen stack, a container is a fenced process started from it, and the engine does the work the client asks for. Next is living with containers day to day: starting them with the right options, looking inside, reading their logs, and stopping and cleaning them up.',
        ],
      },
    ],
    takeaways: [
      'An app is code **plus** its runtime, libraries and config. Building that stack by hand on every machine makes the machines drift.',
      'A **container** is an ordinary Linux process that the kernel gives a private view of files, network and processes, plus resource limits. It is not a small VM.',
      'An **image** is the frozen, read-only stack; a **container** is one run of it with its own writable layer. Pin image tags.',
      'The **`docker`** CLI is a client; the **engine** (`dockerd`) pulls, creates and starts. Socket access is root-equivalent.',
    ],
    relatedLabsIntro:
      'The first lab puts this map on a real machine: talk to the engine, start a container that stays up and one that exits, and read the logs of a container that has already stopped.',
    relatedLabs: [
      {
        challengeId: 'docker-00-first-container-on-the-order-box',
        label: 'First Containers on the Dispatch Host',
      },
    ],
  },
  {
    id: 'run-inspect-and-manage-containers',
    slug: 'run-inspect-and-manage-containers',
    trackId: 'B1',
    eyebrow: '',
    title: 'Run, Inspect, and Manage Containers',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-01-run-order-processor-in-a-container',
    lede:
      'B0 left you with a map: an image is a frozen stack, a container is a fenced process, and the engine does the work the client asks for. This post is the everyday loop on that map — start `my-api`, see what is alive, read what happened when it stopped, peek inside, and clean up without throwing away the evidence.',
    sections: [
      {
        id: 'lifecycle',
        title: 'A container walks four states',
        body: [
          'Take the same small web API from B0. You type **`docker run -d --name web my-api:v1.4`**. That one command is really two steps glued together: **create** a container from the image, then **start** its main process. While `my-api` is up, the container is **running**. When the process exits — on its own, or because you asked it to stop — the container is **exited**. It still has a name, a writable layer, and its logs. Only **`docker rm`** deletes those.',
          'That last step is where the trail goes cold. An exited container looks “gone” in a casual `docker ps`, but the ticket is still on the desk with the notes attached. Shred the ticket (`rm`) and the notes go with it.',
        ],
        figure: {
          animation: 'docker-lifecycle',
          imageAlt:
            'Four states light up in order: created, running, exited with a logs chip still present, then removed where the name and logs are gone.',
          caption:
            'Figure 1.1 — Created → running → exited → removed. Logs survive the stop; `docker rm` deletes them with the container.',
        },
        after: [
          '**Figure 1.1** is the whole map for this post. The rest is the tool for each state: start well, list what is there, read the notes, look inside, and ask the process to leave cleanly.',
        ],
      },
      {
        id: 'start-well',
        title: 'Start well: the flags that change the first minute',
        body: [
          'A bare **`docker run my-api:v1.4`** often looks like nothing happened. Many images’ default commands exit at once — a help text that prints and quits, or a shell that finishes. The container did start; then it exited into the third state in **Figure 1.1**. These four flags make the first minute make sense:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Detach (`-d`):** The prompt returns while the main process keeps running. Use this for a service that should stay up.',
          '**b. Name (`--name`):** Pick a stable name (`web`) instead of a random one you will never type twice.',
          '**c. Command after the image:** Anything after the image name replaces the image’s default command for this run only.',
          '**d. Auto-remove (`--rm`):** Delete the container the moment it exits — handy for one-shots when you do not need the logs later.',
        ],
        code: {
          language: 'bash',
          code: `docker run -d --name web my-api:v1.4          # stays up in the background
docker run --name hello-once alpine:3.20 echo "ready"  # runs once, then exits
docker rm -f web hello-once                   # stop if needed, then remove`,
        },
        callout: {
          kind: 'warn',
          title: 'No main process, no running container',
          body: [
            '**`docker run alpine:3.20`** with no command looks empty because the default shell exits immediately. Check **`docker ps -a`** before assuming the engine failed. The container is there — in the exited state, with logs you can still read.',
          ],
        },
        after: [
          'A name stays taken until you remove the container, even if it never ran. When “name already in use” appears, look with `docker ps -a` and free the name with `docker rm` (or `docker rm -f` to stop and remove in one step).',
        ],
      },
      {
        id: 'see-what-is-there',
        title: 'See what is there: ps, logs, inspect',
        body: [
          'Once `web` is on the host, you need three tools — one for each kind of question. **`docker ps`** shows running containers. **`docker ps -a`** adds the exited ones. That single flag is the difference between “nothing is here” and “something finished (or crashed) and left a trail.”',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. List (`ps` / `ps -a`):** What containers does this engine know about, and are they running or exited?',
          '**b. Logs (`logs`):** What did the main process print? Works on stopped containers too. **`docker logs -f`** follows while something is still running.',
          '**c. Inspect (`inspect`):** The full JSON story — state, exit code, image, mounts, env, network. Use **`--format`** when you only need one field.',
        ],
        code: {
          language: 'bash',
          code: `docker ps -a --filter name=web              # running and exited, filtered by name
docker logs web                             # stdout/stderr from the main process
docker inspect -f '{{.State.Status}} {{.State.ExitCode}}' web  # status + exit code`,
        },
        after: [
          'Treat an exited container like a closed ticket with the notes still attached. Read the notes (`logs`, `inspect`) before you shred the ticket (`rm`) — that is the whole lesson of **Figure 1.1**.',
        ],
      },
      {
        id: 'run-vs-exec',
        title: 'Run makes a new container; exec joins one',
        body: [
          'Two commands look similar and do opposite jobs. **`docker run`** always creates a **new** container from an image — a fresh writable layer and a new main process. **`docker exec`** runs an extra process **inside** a container that is already running. It does not invent a second container, and it does not replace the main process.',
          'Keep `web` running from `my-api:v1.4`. If you need a second copy of the API, that is another **`run`**. If you only need a shell to look around inside the live fence, that is **`exec`**. The main app stays PID 1; your shell is just another process in the same view.',
        ],
        figure: {
          animation: 'docker-run-vs-exec',
          imageAlt:
            'Left: docker run takes my-api:v1.4 and creates a new container with its own writable layer. Right: docker exec adds a shell process inside an existing running container while the main process stays PID 1.',
          caption:
            'Figure 1.2 — `run` makes a new instance from the image. `exec` adds a process inside a container that already exists.',
        },
        code: {
          language: 'bash',
          code: `docker exec -it web sh   # -i keep stdin open · -t allocate a terminal
hostname                 # what this container sees as its hostname
exit`,
        },
        after: [
          '**Figure 1.2** is the rule of thumb. Use `exec` to debug a live container. Use `run` when you want a fresh instance — or when the container is already gone and you need to start again from the image.',
        ],
      },
      {
        id: 'stop-vs-kill',
        title: 'Ask politely, then force: stop vs kill',
        body: [
          'Stopping a container is asking its main process to leave. **`docker stop`** sends [SIGTERM](https://en.wikipedia.org/wiki/SIGTERM) first, waits a grace period (default **10 seconds**), then sends [SIGKILL](https://en.wikipedia.org/wiki/SIGKILL) if the process is still alive. **`docker kill`** sends SIGKILL immediately — no chance to flush buffers or finish a request.',
          'Prefer **stop** in normal operations. Reach for **kill** only when a process is wedged and you already accept that in-flight work may be lost. **`docker start`** can bring an exited container back without creating a new one — same name, same writable layer, same logs so far.',
        ],
        code: {
          language: 'bash',
          code: `docker stop web    # SIGTERM, wait, then SIGKILL if needed
docker start web   # same container, same writable layer
docker kill web    # SIGKILL now — last resort`,
        },
        callout: {
          kind: 'idea',
          title: 'Grace period is a contract',
          body: [
            'Apps that shut down cleanly need to handle SIGTERM. If the process ignores it, the engine always ends at SIGKILL after the wait. You will see this again when we talk about PID 1 and exec-form CMD in a later reading.',
          ],
        },
      },
      {
        id: 'cleanup',
        title: 'Cleanup without surprises',
        body: [
          'Stopped containers, unused images, and build cache quietly fill the disk. Day-one cleanup is enough for now: list what is left, remove the containers you no longer need, and glance at the images you pulled.',
        ],
        code: {
          language: 'bash',
          code: `docker ps -a                 # what this engine still knows about
docker rm hello-once web     # remove exited containers by name
docker images                # local images still on the host
# later: docker system df · docker system prune`,
        },
        after: [
          'Do not run broad prune commands on a shared host until you know what they delete — especially volumes. A later reading covers disk pressure in depth. For now the rule is simple: remove what you started, and read logs before you remove an exited container you care about.',
        ],
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'You can start, list, inspect, debug, stop, and remove containers on the map from B0. Next comes packaging **your** app: a Dockerfile as the recipe, layers as the frozen steps, and the build cache that decides whether a rebuild takes one second or five minutes.',
        ],
      },
    ],
    takeaways: [
      'A container lives as long as its **main process**. Stopped containers keep **logs** and **names** until **`docker rm`**.',
      '**`docker run`** creates a new container; **`docker exec`** adds a process inside one that is already running.',
      'Prefer **`docker stop`** (SIGTERM, then SIGKILL) over **`docker kill`** unless the process is stuck.',
      '**`docker ps -a`**, **`logs`**, and **`inspect`** are your first tools when something exits wrong — read them before you remove the container.',
    ],
    relatedLabsIntro:
      'Practice the loop on a real service image, then inspect and manage a second container that is already on the host.',
    relatedLabs: [
      {
        challengeId: 'docker-01-run-order-processor-in-a-container',
        label: 'Run Dispatch',
      },
      {
        challengeId: 'docker-02-inspect-and-manage-payment-handler',
        label: 'Inspect the Kitchen Service Container',
      },
    ],
  },
  {
    id: 'dockerfiles-layers-and-cache',
    slug: 'dockerfiles-layers-and-cache',
    trackId: 'B2',
    eyebrow: '',
    title: 'Dockerfiles, Layers, and the Build Cache',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-03-write-a-dockerfile-for-order-processor',
    lede:
      'B1 left you running other people’s images — start `my-api`, read what happened, clean up. The other half of the job is packaging **your** app so you next month, a teammate, or a CI runner can rebuild the same image from the same recipe. This post is that recipe: the Dockerfile, the layers it freezes, and the cache that makes rebuilds cheap when you order the steps well.',
    sections: [
      {
        id: 'why-a-dockerfile',
        title: 'Why write a recipe instead of committing a container?',
        body: [
          'You could start a container from `python:3.12-slim`, install packages by hand, copy `app.py` in, and **`docker commit`** the result into `my-api:v1.4`. It works once. Then nobody knows what is inside, which versions you installed, or how to rebuild it when the base image changes.',
          'A **Dockerfile** writes the packaging down as code. It lives next to the source, gets reviewed like code, and **`docker build`** produces the same image from it every time. The next sections are what the instructions mean, how they become the layer stack in **Figure 2.1**, and why the order of those layers decides whether a rebuild takes one second or five minutes (**Figure 2.2**).',
        ],
      },
      {
        id: 'instructions',
        title: 'The instructions you will actually use',
        body: [
          'Take the same small web API from B0 and B1. Packaging `my-api` needs only a handful of lines. Each line is an instruction; most of them add a **layer** to the image.',
        ],
        code: {
          language: 'dockerfile',
          code: [
            'FROM python:3.12-slim',
            'WORKDIR /app',
            'COPY requirements.txt .',
            'RUN pip install --no-cache-dir -r requirements.txt',
            'COPY app.py .',
            'ENV APP_VERSION=v1.4',
            'EXPOSE 8000',
            'CMD ["python", "app.py"]',
          ].join('\n'),
        },
        table: {
          headers: ['Instruction', 'Runs at', 'What it does'],
          rows: [
            ['`FROM`', 'build', 'Start from another image (`-slim` / `alpine` keep size down)'],
            ['`WORKDIR`', 'build', 'Set the working directory (creates it if missing)'],
            ['`COPY`', 'build', 'Copy files from the **build context** into the image'],
            ['`RUN`', 'build', 'Run a command at build time; each `RUN` is a layer'],
            ['`ENV`', 'build + run', 'Defaults you can override later with `docker run -e`'],
            ['`EXPOSE`', 'docs', 'Documents a port — does **not** publish it'],
            ['`CMD`', 'run', 'Default command when the container starts'],
          ],
        },
        after: [
          'The folder you pass to `docker build` is the **build context**. Paths on the left of `COPY` are relative to that folder. A **`.dockerignore`** file keeps junk (`.git`, `node_modules`, local env files) out of the context so builds stay small and secrets stay off the wire.',
        ],
      },
      {
        id: 'layers',
        title: 'Each instruction freezes a layer',
        body: [
          'Think of `my-api:v1.4` as a stack of read-only snapshots. `FROM` is the bottom. Each `RUN` or `COPY` adds another layer on top. When you start container `web`, the engine puts a thin **writable layer** above the stack for anything the process writes. Delete `web` and that writable layer goes with it; the image layers stay.',
        ],
        figure: {
          animation: 'docker-layer-stack',
          imageAlt:
            'Dockerfile lines for my-api stack into read-only image layers from FROM up through COPY app.py; a writable layer labeled container sits on top.',
          caption:
            'Figure 2.1 — Build freezes read-only layers. A running container adds one writable layer on top — and that layer dies with the container.',
        },
        after: [
          '**Figure 2.1** is why two containers from the same image do not duplicate the whole filesystem. They share the read-only stack and each keep their own writable top — the same image-vs-instance split from B0.',
        ],
      },
      {
        id: 'cache-order',
        title: 'Order decides what the cache can save',
        body: [
          'On the next build, the engine reuses a cached layer only if that instruction **and every instruction before it** are unchanged. The first changed step, and every step after it, runs again.',
          'That is why order matters. Copy the file that rarely changes (`requirements.txt`) and install dependencies **before** copying the code that changes all the time. Edit `app.py` and only the last layer rebuilds. Copy the code first, then install, and every edit reinstalls every package — the left side of **Figure 2.2**.',
        ],
        figure: {
          animation: 'docker-cache-bust',
          imageAlt:
            'Left: code copied before dependencies — editing app.py rebuilds every layer in red. Right: dependencies first — only the last COPY of app.py rebuilds in green.',
          caption:
            'Figure 2.2 — Code-first ordering busts the cache on every edit. Deps-first keeps the expensive layers cached.',
        },
        callout: {
          kind: 'tip',
          title: 'Clean up in the same layer',
          body: [
            'Package managers leave caches behind. Chain install and cleanup in **one** `RUN` (`apt-get update && apt-get install … && rm -rf /var/lib/apt/lists/*`). A later `RUN rm …` cannot shrink earlier layers — the bytes are already frozen underneath, the same rule you will meet again with secrets in B4.',
          ],
        },
      },
      {
        id: 'multi-stage',
        title: 'Build fat, ship slim: multi-stage',
        body: [
          'Compilers, test tools, and download caches are useful at **build** time and wasteful in the image you run. A **multi-stage** Dockerfile uses more than one `FROM`. The first stage builds the artifact; a later stage starts from a slim base and **`COPY --from=`** only what you need to run — **Figure 2.3**.',
        ],
        figure: {
          animation: 'docker-multistage',
          animate: false,
          imageAlt:
            'A fat builder stage with compilers and caches on the left; an arrow copies only the my-api binary into a slim runtime image on the right.',
          caption:
            'Figure 2.3 — Build in a fat stage. Copy only the artifact into a slim runtime image.',
        },
        code: {
          language: 'dockerfile',
          code: [
            'FROM golang:1.22 AS build',
            'WORKDIR /src',
            'COPY . .',
            'RUN CGO_ENABLED=0 go build -o /out/my-api',
            '',
            'FROM gcr.io/distroless/static',
            'COPY --from=build /out/my-api /my-api',
            'CMD ["/my-api"]',
          ].join('\n'),
        },
        after: [
          'The final image never held the compiler. Smaller images pull faster, start faster, and give attackers less to find — keep that slim base when you add a health probe in B3.',
        ],
      },
      {
        id: 'build-run-replace',
        title: 'Build, run, replace',
        body: [
          'Images are immutable. A running `web` keeps the image it was started from, even if you rebuild under the same tag. Shipping a change is always the same loop from B1’s lifecycle: build a new image, remove the old container, start a new one from the new image.',
        ],
        code: {
          language: 'bash',
          code: `docker build -t my-api:v1.4 .
docker rm -f web
docker run -d --name web -p 8081:8000 my-api:v1.4
docker history my-api:v1.4`,
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'You can write a recipe for `my-api`, keep the cache happy (**Figure 2.2**), and ship a slim image (**Figure 2.3**). Next is making that image behave well when something stops it: PID 1 and signals, running as non-root, and a health check that means “the app works,” not just “the process is up.”',
        ],
      },
    ],
    takeaways: [
      'A **Dockerfile** is the reviewed recipe for an image; most instructions freeze a **layer**.',
      'Order steps from least to most frequently changed so the **build cache** does the work.',
      'Clean up package caches in the **same** `RUN` that created them — later layers cannot shrink earlier ones.',
      'Rebuilds do not change running containers; **replace** the container to pick up a new image.',
    ],
    relatedLabsIntro:
      'Write a Dockerfile for a service, then lean on the cache and a clean image so rebuilds stay fast.',
    relatedLabs: [
      {
        challengeId: 'docker-03-write-a-dockerfile-for-order-processor',
        label: 'Write a Dockerfile for Dispatch',
      },
      {
        challengeId: 'docker-04-fast-rebuilds-and-a-clean-image',
        label: 'Fast Rebuilds for Dispatch',
      },
    ],
  },
  {
    id: 'images-that-behave-in-production',
    slug: 'images-that-behave-in-production',
    trackId: 'B3',
    eyebrow: '',
    title: 'Images That Behave in Production',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-06-run-order-processor-as-non-root',
    lede:
      'B2 left you able to build and replace `my-api:v1.4`. An image that builds and starts is not finished. Production asks three more questions: does the app hear **stop**, does it run as a **non-root** user, and can the engine tell **healthy** from merely **alive**? This post answers those three.',
    sections: [
      {
        id: 'why-it-runs-isnt-enough',
        title: 'Why “it runs” is not enough',
        body: [
          'On a laptop, “`web` is Up” is often enough. On a shared host, three quiet failures show up next:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. A stop that kills mid-request:** `docker stop` waits ten seconds, then SIGKILLs because PID 1 never heard SIGTERM.',
          '**b. A process that owns every file as root:** a bug or breakout starts with the highest privilege the container has.',
          '**c. A container that looks Up while the app is hung:** the main process is alive; nobody asked whether it still answers.',
        ],
        after: [
          'None of those are engine bugs. They are choices in how the image’s main process is started, which user it runs as, and whether anyone probes the app. The rest of this post takes those choices one at a time.',
        ],
      },
      {
        id: 'pid1-and-signals',
        title: 'PID 1 must hear SIGTERM',
        body: [
          'You already know from B1 that **`docker stop`** sends [SIGTERM](https://en.wikipedia.org/wiki/SIGTERM), waits, then [SIGKILL](https://en.wikipedia.org/wiki/SIGKILL). That signal goes to **PID 1** inside the container — the main process for `web`.',
          'How you write `CMD` decides who PID 1 is. **Exec form** is a JSON list: `CMD ["python", "app.py"]`. The engine starts `python` directly as PID 1, so SIGTERM reaches `my-api` and it can drain requests and exit. **Shell form** is a plain string: `CMD python app.py`. The engine starts `/bin/sh -c "…"`, so **`sh` is PID 1** and the app is its child. Many shells ignore SIGTERM; the engine waits the grace period, then SIGKILLs everything mid-request — the left side of **Figure 3.1**.',
        ],
        figure: {
          animation: 'docker-pid1-signals',
          imageAlt:
            'Left: shell-form CMD — sh is PID 1, ignores SIGTERM, timer hits 10s, SIGKILL mid-request. Right: exec-form CMD — my-api is PID 1, drains, exits 0.',
          caption:
            'Figure 3.1 — Shell form: sh eats SIGTERM and you get a hard kill. Exec form: the app hears stop and exits cleanly.',
        },
        code: {
          language: 'dockerfile',
          code: [
            '# Prefer exec form — app is PID 1',
            'CMD ["python", "app.py"]',
            '',
            '# Avoid shell form — sh is PID 1',
            '# CMD python app.py',
          ].join('\n'),
        },
        after: [
          '**Figure 3.1** is the rule. **`ENTRYPOINT`** and **`CMD`** work together: entrypoint is the fixed binary, cmd is the default arguments. Prefer exec form for both. Anything you pass after the image name on `docker run` replaces `CMD`, not `ENTRYPOINT`.',
        ],
        callout: {
          kind: 'idea',
          title: 'Grace period is still a contract',
          body: [
            'Exec form only delivers the signal. The app still has to handle SIGTERM — finish in-flight work, flush, exit. If it ignores the signal, the engine still ends at SIGKILL after the wait.',
          ],
        },
      },
      {
        id: 'non-root',
        title: 'Run as someone other than root',
        body: [
          'By default many images run `web` as **root** inside the container. That is convenient for installs at **build** time and dangerous at **run** time: a bug or breakout starts with the highest privilege the container has — it can rewrite `/app`, read any file the image shipped, and look like root on the host’s user namespace mapping.',
          'The fix is a **`USER`** instruction (or `docker run --user`) **after** the files are in place. Create a dedicated user in the Dockerfile, leave the app files owned so that user cannot rewrite them (or **`COPY --chown=`** when the process must write), then switch. Prefer a **numeric** UID (`USER 10001`) so orchestrators can verify `runAsNonRoot` without depending on `/etc/passwd` names.',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Build as root, run as a user:** Install packages and copy files first; only then switch with `USER`.',
          '**b. Numeric UID:** `USER 10001` travels cleanly across hosts; a name alone can disappear in a slim base.',
          '**c. Ports above 1024:** Binding below 1024 still needs root (or a capability). Prefer `my-api` on **8000** and publish it on the host.',
        ],
        code: {
          language: 'dockerfile',
          code: [
            'RUN useradd --create-home --uid 10001 --shell /usr/sbin/nologin appuser',
            'COPY app.py /app/',
            'USER 10001',
            'CMD ["python", "/app/app.py"]   # exec form + non-root together',
          ].join('\n'),
        },
        after: [
          'Confirm with **`docker exec web id`** — you want `uid=10001`, not `uid=0(root)`. If the process cannot write where it needs to, fix ownership at build time — do not switch back to root to paper over it. A later reading covers dropping capabilities and a read-only root filesystem; non-root is the first and biggest step.',
        ],
      },
      {
        id: 'healthcheck',
        title: 'Alive is not healthy',
        body: [
          'The engine already knows whether the **main process** is up. That is not the same as “`my-api` answers.” A hung worker, a wedged event loop, or a dependency that never connected can leave the process alive and the service useless — the left side of **Figure 3.2**.',
          'A **`HEALTHCHECK`** runs a small command inside the container on a schedule. Exit **0** means healthy; non-zero means unhealthy. `docker ps` then shows `(healthy)` or `(unhealthy)`, and Compose can wait for a dependency to be healthy before starting the next service.',
        ],
        figure: {
          animation: 'docker-health-states',
          imageAlt:
            'Left: process Up with no probe while my-api is hung. Right: healthcheck ticks move starting → healthy → unhealthy when probes fail.',
          caption:
            'Figure 3.2 — Without a probe, Up only means the process exists. With a HEALTHCHECK, the engine tracks starting → healthy → unhealthy.',
        },
        code: {
          language: 'dockerfile',
          code: [
            'HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \\',
            '  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen(\'http://127.0.0.1:8000/health\', timeout=2)"]',
          ].join('\n'),
        },
        tableAfter: {
          headers: ['Flag', 'Meaning'],
          rows: [
            ['`--interval`', 'How often to run the probe'],
            ['`--timeout`', 'How long one probe may take'],
            ['`--start-period`', 'Warm-up window — failures do not count yet'],
            ['`--retries`', 'Failed probes in a row before unhealthy'],
          ],
        },
        callout: {
          kind: 'warn',
          title: 'Probe with what the image already has',
          body: [
            'Slim images often lack `curl` or `wget`. Use the language runtime already in the image, or a tiny binary you installed on purpose. Adding a fat tool only for health checks undoes the slim base you chose in **Figure 2.3**.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          '`my-api` now stops cleanly (**Figure 3.1**), runs as a normal user, and can say when it is healthy (**Figure 3.2**). Next is config and secrets: defaults in the image, overrides at run time, and keeping keys out of layers where `docker history` can still see them.',
        ],
      },
    ],
    takeaways: [
      'Use **exec-form** `CMD` / `ENTRYPOINT` so the app is PID 1 and hears **SIGTERM** on `docker stop`.',
      'Switch to a **non-root** numeric `USER` after files are owned correctly; prefer ports above 1024.',
      'A **HEALTHCHECK** tells the engine the app works — not only that the process is up.',
      'Probe with tools already in the image; slim bases often have no `curl`.',
    ],
    relatedLabsIntro:
      'Run a service as a non-root user, then add a health check so “Up” means the app answers.',
    relatedLabs: [
      {
        challengeId: 'docker-06-run-order-processor-as-non-root',
        label: 'Run Dispatch as Non-Root',
      },
      {
        challengeId: 'docker-07-health-check-for-order-processor',
        label: 'Health Check for Dispatch',
      },
    ],
  },
  {
    id: 'config-and-secrets',
    slug: 'config-and-secrets',
    trackId: 'B4',
    eyebrow: '',
    title: 'Config and Secrets',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-08-configure-order-processor-with-env-files',
    lede:
      'B3 left `my-api` stopping cleanly, running as non-root, and reporting health. The same image still has to run in more than one place — a laptop, a staging host, production — with different settings and without baking anyone’s keys into the layers. This post is how config gets into a container, which source wins when several conflict (**Figure 4.1**), and why “delete the secret in a later layer” is not a delete (**Figure 4.2**).',
    sections: [
      {
        id: 'same-image-different-places',
        title: 'Same image, different places',
        body: [
          'An image is supposed to be reusable. The database host, the log level, the feature flag — those change by environment. If you bake them into `my-api:v1.4`, you need a new build for every place the app runs. If you pass them at **run** time, one image serves them all.',
          'The engine gives you three common knobs for that:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. `ENV` in the Dockerfile:** defaults that travel with every container from that image.',
          '**b. `--env-file`:** a file of `KEY=value` lines for an environment’s batch of settings.',
          '**c. `-e` on `docker run`:** one-off overrides that beat the file for a single key.',
        ],
        after: [
          'The question is not only how to set them — it is which one wins when they disagree. That is **Figure 4.1**.',
        ],
      },
      {
        id: 'precedence',
        title: 'Who wins: image, env file, or -e?',
        body: [
          'Take one key for `web`: **`LOG_LEVEL`**. The Dockerfile sets **`ENV LOG_LEVEL=info`**. Staging’s `staging.env` has `LOG_LEVEL=warn`. Tonight you want a louder run, so you add **`-e LOG_LEVEL=debug`**. **Figure 4.1** walks those three sources left to right — the container sees **`debug`**, the rightmost win.',
        ],
        figure: {
          animation: 'docker-config-precedence',
          imageAlt:
            'Three layers of config for my-api: image ENV LOG_LEVEL=info, then env-file LOG_LEVEL=warn, then -e LOG_LEVEL=debug; the container finally sees debug.',
          caption:
            'Figure 4.1 — Image default → env file → `-e`. The rightmost source wins for each key.',
        },
        code: {
          language: 'bash',
          code: `# staging.env contains LOG_LEVEL=warn and DB_HOST=notes-db
docker run -d --name web \\
  --env-file ./staging.env \\   # batch for this environment
  -e LOG_LEVEL=debug \\         # beats the file for this one key
  my-api:v1.4`,
        },
        after: [
          'Use the image for safe defaults, an env file for an environment’s batch, and `-e` for the one or two values you are overriding right now. Keep the file out of the image — pass it at run time. And remember: Docker’s **`--env-file`** is **not** a shell file — no quote stripping, no `$VAR` expansion.',
        ],
        callout: {
          kind: 'warn',
          title: 'Env vars are a poor vault',
          body: [
            'Anything in the environment is easy to read: `docker inspect`, a crash dump, a child process, a debug page. Prefer env vars for non-secret config (`LOG_LEVEL`, `DB_HOST`, feature flags). Put real secrets in files the process opens at run time — next section.',
          ],
        },
      },
      {
        id: 'secrets-in-layers',
        title: 'Deleting a secret in a later layer does not delete it',
        body: [
          'A common mistake when building `my-api`: `COPY api-key.txt /`, use it in a `RUN`, then `RUN rm /api-key.txt`. The file is gone from the **final** filesystem view, but it still lives in an **earlier layer** — the same “later layers cannot shrink earlier ones” rule from B2 (**Figure 2.1**). Anyone with the image can check out that layer — or simply run `docker history` and spot the clue. That is the left side of **Figure 4.2**.',
          'Build-time secrets need a path that never writes them into a layer. BuildKit’s **`RUN --mount=type=secret`** mounts the secret for that one command only; it does not land in the image — the right side of **Figure 4.2**.',
        ],
        figure: {
          animation: 'docker-secret-in-layers',
          imageAlt:
            'Left: secret copied then removed in a later layer — still readable in an earlier layer. Right: secret mount used only during RUN and never stored in any layer.',
          caption:
            'Figure 4.2 — A later `rm` cannot erase an earlier layer. A secret mount never becomes a layer at all.',
        },
        code: {
          language: 'dockerfile',
          code: [
            '# BuildKit: secret never lands in a layer',
            'RUN --mount=type=secret,id=npmrc \\',
            '    cp /run/secrets/npmrc ~/.npmrc && npm ci && rm ~/.npmrc',
          ].join('\n'),
        },
        after: [
          '**Figure 4.2** closes the build-time leak. Runtime secrets are a different path — a file the process opens after start, not an `ENV` and not a plain `-e` that `docker inspect` will print.',
        ],
      },
      {
        id: 'runtime-secrets',
        title: 'Runtime secrets are mounted files',
        body: [
          'At run time, give `web` a key as a **file**, not an environment variable. Mount a host file (or a tmpfs path you will use again in B5) and point the app at that path with a non-secret setting such as `API_KEY_FILE=/run/secrets/api_key`.',
        ],
        code: {
          language: 'bash',
          code: `docker run -d --name web \\
  --env-file ./staging.env \\
  -e API_KEY_FILE=/run/secrets/api_key \\
  -v "$PWD/api_key:/run/secrets/api_key:ro" \\   # file in, not -e KEY=...
  my-api:v1.4
docker history my-api:v1.4                      # skim before you push`,
        },
        callout: {
          kind: 'idea',
          title: 'Check before you push',
          body: [
            'Before an image leaves your machine, skim **`docker history`**. If a key or token appears anywhere in the history, rebuild with a secret mount (**Figure 4.2**) — do not just retag and hope.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Config and secrets decide what the process **sees** (**Figure 4.1**, **Figure 4.2**). Next is where its **writes** go: the writable layer that dies with the container, named volumes that outlive it, bind mounts that share a host folder, and tmpfs that lives only in memory.',
        ],
      },
    ],
    takeaways: [
      'Pass environment-specific config at **run** time so one image serves many places.',
      'Precedence is **image `ENV` → `--env-file` → `-e`**; the last source wins per key.',
      'Do not store secrets in env vars or image layers — a later `rm` does not erase earlier layers.',
      'Use **BuildKit secret mounts** at build time and **mounted files** at run time for real secrets.',
    ],
    relatedLabsIntro:
      'Configure dispatch with an env file and overrides, then keep a key out of the kitchen image layers.',
    relatedLabs: [
      {
        challengeId: 'docker-08-configure-order-processor-with-env-files',
        label: 'Configure Dispatch with an Env File',
      },
      {
        challengeId: 'docker-09-keep-the-payment-key-out-of-the-image',
        label: 'Keep the Kitchen Key Out of the Image',
      },
    ],
  },
  {
    id: 'where-container-data-lives',
    slug: 'where-container-data-lives',
    trackId: 'B5',
    eyebrow: '',
    title: 'Where Container Data Lives',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-10-move-orders-db-to-a-named-volume',
    lede:
      'B4 decided what `web` **sees** (config and secrets). This post decides where its **writes** go. The writable layer from B0 is convenient and temporary — anything parked only there disappears on `docker rm`. The map instead is named volumes, bind mounts, and tmpfs (**Figure 5.1**, **Figure 5.2**), plus the permissions and backup habits that keep data alive across a replace.',
    sections: [
      {
        id: 'writable-layer-dies',
        title: 'The writable layer dies with the container',
        body: [
          'Every container gets a thin writable layer on top of the image — the same top layer from **Figure 2.1**. Suppose `notes-db` stores `notes.db` only there. You ship a fix, run **`docker rm -f notes-db`**, and start a new container from the same image. The database file is gone. Rebuild and replace wiped the only copy — the left side of **Figure 5.1**.',
          'That is fine for scratch. It is wrong for anything you would restore after a redeploy. Mount a **named volume** at the data path, replace the container, remount the same volume name, and the files come back — the right side of **Figure 5.1**.',
        ],
        figure: {
          animation: 'docker-writable-layer-loss',
          imageAlt:
            'Left: notes.db in the writable layer vanishes after docker rm. Right: named volume notes-data reattaches to the replacement container with the data intact.',
          caption:
            'Figure 5.1 — Writable-layer data dies with `rm`. A named volume reattaches to the next container.',
        },
        after: [
          '**Figure 5.1** is why “replace the container” from B1/B2 is safe only when real data lives outside the writable layer. The rest of this post is the three places that can hold it.',
        ],
      },
      {
        id: 'three-places',
        title: 'Three places data can live',
        body: [
          'Keep `notes-db` and `web` in mind. You need durable database files, a live templates folder while you edit on the laptop, and a RAM-only scratch path for a key the process opens at run time (B4). Those are three different homes — **Figure 5.2**:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Named volume:** Docker-managed storage under a name you choose (`notes-data`). Replace the container, mount the same name, files stay. Default for databases and persistent app data.',
          '**b. Bind mount:** A **specific host path** (`$PWD/templates`) mapped into the container. Edits go both ways in real time — great for local templates or source; risky in production if the host path drifts.',
          '**c. tmpfs:** Lives in memory only. Fast, never written to disk, gone when the container stops. Right for sensitive scratch or a hot cache you do not want on disk.',
        ],
        figure: {
          animation: 'docker-mount-types',
          imageAlt:
            'Three lanes: named volume managed by Docker, bind mount to a live host folder, and tmpfs in RAM that vanishes on stop.',
          caption:
            'Figure 5.2 — Volume: Docker-managed and durable. Bind: live host folder. tmpfs: RAM only.',
        },
        code: {
          language: 'bash',
          code: `docker volume create notes-data
docker run -d --name notes-db \\
  -v notes-data:/var/lib/db notes-db:1.2          # a · durable DB files
docker run --rm -v "$PWD/templates:/templates:ro" \\
  my-api:v1.4                                    # b · live host folder, read-only
docker run --rm --tmpfs /run/secrets:size=16m \\
  my-api:v1.4                                    # c · RAM-only scratch`,
        },
        tableAfter: {
          headers: ['Kind', 'Lives where', 'Survives `rm`?', 'Best for'],
          rows: [
            ['Writable layer', 'Container only', 'No', 'Throwaway scratch'],
            ['Named volume', 'Docker-managed host storage', 'Yes', 'Databases, persistent data'],
            ['Bind mount', 'A host path you choose', 'Yes (on the host)', 'Dev sync, config templates'],
            ['tmpfs', 'RAM', 'No (gone on stop)', 'Secrets scratch, hot cache'],
          ],
        },
        after: [
          'Add **`:ro`** on a bind mount when the process should only read (templates, config). Prefer a named volume over a bind for production data so the host path is not part of the contract.',
        ],
        callout: {
          kind: 'idea',
          title: 'Read-only when the process should not write',
          body: [
            'A bind mount of templates or config with **`:ro`** stops a bug from rewriting host files. If the app must write, use a named volume or a dedicated writable path — do not leave a production host folder mounted read-write “just in case.”',
          ],
        },
      },
      {
        id: 'permissions-and-backups',
        title: 'Permissions and backups',
        body: [
          'The user inside the container — UID **10001** from B3 — must be able to read and write the mount. If `notes-data` was created as root and `notes-db` runs as 10001, writes fail with “permission denied” on a path that looks fine on the host. Align ownership when you create the volume, or set permissions deliberately before the first start.',
          'Backing up a named volume is a copy out of Docker’s storage: run a one-shot container that mounts `notes-data` and streams a tarball to the host. Restoring is the reverse. Do not assume `docker rm` is undoable if the only copy lived in the writable layer (**Figure 5.1**).',
        ],
        code: {
          language: 'bash',
          code: `docker run --rm -v notes-data:/data -v "$PWD:/backup" \\
  alpine:3.20 tar czf /backup/notes-data.tgz -C /data .   # backup
docker run --rm -v notes-data:/data -v "$PWD:/backup" \\
  alpine:3.20 tar xzf /backup/notes-data.tgz -C /data     # restore`,
        },
        callout: {
          kind: 'warn',
          title: '`docker rm -v` deletes anonymous volumes',
          body: [
            'Named volumes you created on purpose (`notes-data`) stay until you **`docker volume rm`** them. Anonymous volumes attached with a bare `-v /var/lib/db` can disappear with **`docker rm -v`**. Know which kind you mounted before you clean up.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Data has a home (**Figure 5.1**, **Figure 5.2**). Next is how `web` and `notes-db` **talk**: the default bridge versus a user-defined network with name-based DNS, and the difference between documenting a port with `EXPOSE` and actually publishing it with `-p`.',
        ],
      },
    ],
    takeaways: [
      'The **writable layer** dies with the container — do not keep real data only there.',
      '**Named volumes** are the default durable store; **bind mounts** share a host path; **tmpfs** is RAM-only.',
      'Match **UID/permissions** between the process and the mount or writes fail quietly.',
      'Know named vs anonymous volumes before you `rm -v`; back up named volumes with a one-shot mount + tar.',
    ],
    relatedLabsIntro:
      'Move a database onto a named volume, then use bind mounts and tmpfs where a live host folder or RAM-only scratch is the right tool.',
    relatedLabs: [
      {
        challengeId: 'docker-10-move-orders-db-to-a-named-volume',
        label: 'Move Orders DB to a Named Volume',
      },
      {
        challengeId: 'docker-11-live-templates-with-bind-mounts-and-tmpfs',
        label: 'Live Templates with Bind Mounts and tmpfs',
      },
    ],
  },
  {
    id: 'container-networking',
    slug: 'container-networking',
    trackId: 'B6',
    eyebrow: '',
    title: 'Container Networking',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-12-connect-services-on-a-user-defined-network',
    lede:
      'B5 gave `web` and `notes-db` a place for their data. They still have to **find** each other, and you still have to decide what the outside world may reach. This post is the fenced network view from B0, default bridge versus a user-defined network with name-based DNS (**Figure 6.1**), and the difference between documenting a port and publishing one (**Figure 6.2**).',
    sections: [
      {
        id: 'what-a-container-sees',
        title: 'What a container sees on the network',
        body: [
          'Remember the private network view from B0: inside the fence, `my-api` thinks it has a normal stack — an interface, an IP, ports it can bind. Outside, the host and other containers only see what you deliberately connect. Isolation is the default; reachability is something you add.',
          'That split creates two jobs for this post. First: how does container `web` reach container `notes-db` by a stable name? Second: which ports, if any, should open on the host so a browser or a local tool can talk in?',
        ],
        after: [
          'Start with how containers reach each other. Publishing to the host comes after they already share a network.',
        ],
      },
      {
        id: 'bridges-and-dns',
        title: 'Default bridge vs user-defined network',
        body: [
          'Put `web` and `notes-db` on Docker’s **default bridge** and they can reach each other by **IP**, but not by **name**. Hard-code `172.17.0.3` today and tomorrow’s recreate has a different address — the left side of **Figure 6.1**.',
          'Create a **user-defined bridge** and attach both containers. The engine’s embedded DNS resolves each container’s **name** (or network alias). Inside `web`, `notes-db` becomes a real hostname. That is the usual pattern for an app and its database on one host — the right side of **Figure 6.1**.',
        ],
        figure: {
          animation: 'docker-default-vs-user-bridge',
          imageAlt:
            'Left: default bridge — getent hosts notes-db fails, only IPs work. Right: user-defined network — notes-db resolves to 172.18.0.2; a container on neither network is unreachable.',
          caption:
            'Figure 6.1 — Default bridge: IPs only. User-defined network: names resolve. Off-network containers stay unreachable.',
        },
        code: {
          language: 'bash',
          code: `docker network create appnet                    # user-defined bridge + DNS
docker run -d --name notes-db --network appnet notes-db:1.2
docker run -d --name web --network appnet my-api:v1.4
# inside web: getent hosts notes-db  →  resolves`,
        },
        after: [
          '**Figure 6.1** is the rule. You can also **`docker network connect appnet web`** / **`disconnect`** on a running container. A container on no shared network with its peer cannot talk to it — even if you once knew the old IP. For a network that must never reach the outside world, create it with **`--internal`**; peers still resolve by name, the host gateway does not.',
        ],
      },
      {
        id: 'publish-vs-expose',
        title: 'EXPOSE documents; -p publishes',
        body: [
          '**`EXPOSE 8000`** in the Dockerfile is documentation for humans and tools. It does not open a hole on the host. **`-p host:container`** (publish) maps a host port to a container port so traffic from outside can arrive.',
          'Where you bind on the host matters. The three doors in **Figure 6.2**:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. `0.0.0.0:8080` (default `-p 8080:8000`):** Reachable from other machines. Right for a public API.',
          '**b. `127.0.0.1:8080`:** Host-only. Right for a tool on the same box that should not face the LAN.',
          '**c. No `-p` at all:** Unpublished. `notes-db` stays on `appnet`; `web` reaches it by name; the outside world never gets a port.',
        ],
        figure: {
          animation: 'docker-port-publish',
          imageAlt:
            'Outside traffic reaches 0.0.0.0:8080, is limited to the host on 127.0.0.1:8080, and is blocked for an unpublished notes-db.',
          caption:
            'Figure 6.2 — `0.0.0.0` publishes widely; `127.0.0.1` is host-only; unpublished stays on the network only.',
        },
        code: {
          language: 'bash',
          code: `docker run -d --name web --network appnet \\
  -p 8080:8000 my-api:v1.4                 # publish API on the host
docker run -d --name notes-db --network appnet notes-db:1.2
# notes-db has no -p: only reachable on appnet by name`,
        },
        after: [
          'Prefer **c** for databases that only peers need. Prefer **b** when a local admin tool must reach a port. Prefer **a** only for the service you mean to expose.',
        ],
        callout: {
          kind: 'idea',
          title: 'Debug from inside the fence',
          body: [
            'When `web` “cannot connect” to `notes-db`, **`docker exec -it web sh`** and try the name from there (`getent hosts notes-db`, then a tiny HTTP or DB client). Failures that only appear from the host are often publish mistakes (**Figure 6.2**), not app bugs.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Hand-written `docker run` lines for `web`, `notes-db`, `appnet`, and volumes do not scale past a couple of services. Next is **Compose**: one file for services, networks, and volumes, start order that waits for healthy (**Figure 3.2**), and overrides for dev versus prod.',
        ],
      },
    ],
    takeaways: [
      'Containers are isolated by default; a **user-defined network** adds **name-based DNS** so `web` can reach `notes-db` by name.',
      '**`EXPOSE`** documents a port; **`-p`** publishes it on the host.',
      'Bind published ports to **`127.0.0.1`** when only the host should reach them; leave databases unpublished when they only need peers on the network.',
      'Debug connectivity **from inside** a container before blaming the app.',
    ],
    relatedLabsIntro:
      'Put services on a user-defined network, then publish only the ports that should be reachable from outside.',
    relatedLabs: [
      {
        challengeId: 'docker-12-connect-services-on-a-user-defined-network',
        label: 'Connect Services on a User-Defined Network',
      },
      {
        challengeId: 'docker-13-publish-only-the-ports-you-need',
        label: 'Publish Only the Ports You Need',
      },
    ],
  },
  {
    id: 'compose-the-stack',
    slug: 'compose-the-stack',
    trackId: 'B7',
    eyebrow: '',
    title: 'Compose the Stack',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-14-compose-the-order-stack',
    lede:
      'B6 left you wiring `web`, `notes-db`, `appnet`, and `notes-data` with a handful of `docker run` lines. That works until the fifth flag drifts between laptop and staging. **Compose** turns the same stack into one reviewed file: services, networks, volumes, and how they start. This post is that file (**Figure 7.1**), start order that waits for healthy (**Figure 7.2**), and overrides that keep dev and prod honest (**Figure 7.3**).',
    sections: [
      {
        id: 'why-compose',
        title: 'Why Compose instead of a script of runs?',
        body: [
          'Each `docker run` is a full sentence: image, name, network, mounts, env, publish. For `web` and `notes-db` that is already a short script — and the third copy is where a flag goes missing. Compose writes those facts once in YAML. **`docker compose up`** creates the network, volumes, and containers together; **`down`** tears them down as a unit — **Figure 7.1**.',
        ],
        figure: {
          animation: 'docker-compose-up',
          imageAlt:
            'Many docker run lines for web and notes-db collapse into one compose.yaml; up creates network, volume, and services together.',
          caption:
            'Figure 7.1 — One file replaces a script of runs. `up` brings network, volumes, and services up together.',
        },
        after: [
          '**Figure 7.1** is the promise. The next sections are what goes in the file, how start order waits for a real ready signal, and how one base file serves more than one environment.',
        ],
      },
      {
        id: 'anatomy',
        title: 'Anatomy of compose.yaml',
        body: [
          'Write the same stack from B5 and B6 in one place. A minimal file has three kinds of top-level keys:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. `services`:** Each entry is roughly one container — `web` from `my-api:v1.4`, `notes-db` from `notes-db:1.2`.',
          '**b. `volumes`:** Named volumes such as `notes-data` (B5), declared once and mounted into a service.',
          '**c. `networks`:** Optional. Leave them out and Compose creates a **default project network** so service names resolve like the user-defined bridge from B6.',
        ],
        code: {
          language: 'yaml',
          code: [
            'services:',
            '  web:',
            '    image: my-api:v1.4',
            '    ports:',
            '      - "8080:8000"',
            '    environment:',
            '      DB_HOST: notes-db',
            '    depends_on:',
            '      notes-db:',
            '        condition: service_healthy',
            '  notes-db:',
            '    image: notes-db:1.2',
            '    volumes:',
            '      - notes-data:/var/lib/db',
            '    healthcheck:',
            '      test: ["CMD", "pg_isready", "-U", "notes"]',
            '      interval: 5s',
            '      retries: 5',
            'volumes:',
            '  notes-data:',
          ].join('\n'),
        },
        after: [
          'Day-to-day from the directory that holds the file: **`docker compose up -d`**, **`ps`**, **`logs -f`**, **`down`**. Add **`-v`** to `down` only when you intend to delete named volumes too — that trap returns at the end of this post.',
        ],
      },
      {
        id: 'depends-healthy',
        title: 'Start order: waiting for healthy',
        body: [
          'Plain **`depends_on: [notes-db]`** only waits until the **container has started** — not until Postgres inside is ready. `web` boots, opens a connection, and fails while `notes-db` is still initializing — the left side of **Figure 7.2**.',
          'Pair `depends_on` with **`condition: service_healthy`** and a **HEALTHCHECK** on `notes-db` (B3 / **Figure 3.2**). Compose then waits until the probe is green before starting `web` — the right side of **Figure 7.2**.',
        ],
        figure: {
          animation: 'docker-depends-healthy',
          imageAlt:
            'Left: plain depends_on — web starts while notes-db boots and connection errors. Right: service_healthy — web waits until the probe is green.',
          caption:
            'Figure 7.2 — Plain depends_on waits for start. `service_healthy` waits for the probe.',
        },
        after: [
          '**Figure 7.2** only works if the dependency has a real probe. A HEALTHCHECK that always exits 0 is theatre — `web` will still race a database that is not ready.',
        ],
        callout: {
          kind: 'idea',
          title: 'Healthy means the app answers',
          body: [
            'Reuse the B3 lesson: the probe must exercise what `web` needs from `notes-db` (accept connections, not merely “process up”). Otherwise `service_healthy` is the same race as plain `depends_on`.',
          ],
        },
      },
      {
        id: 'overrides-and-env',
        title: 'Dev and prod from one base file',
        body: [
          'Keep one **`compose.yaml`** for the shared shape of `web` and `notes-db`. Layer environment differences on top instead of forking the whole file — **Figure 7.3**:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Override files:** `compose.override.yaml` for local binds and debug ports (Compose loads it automatically), or an explicit `compose.prod.yaml` you pass with `-f`.',
          '**b. Profiles:** Gate optional services — `docker compose --profile debug up` starts a debug sidecar only when you ask.',
          '**c. `.env` interpolation:** A `.env` next to the compose file fills `${IMAGE_TAG}` and host ports. Still not a vault for production secrets (B4).',
        ],
        figure: {
          animation: 'docker-compose-merge',
          animate: false,
          imageAlt:
            'Base compose.yaml with web and notes-db plus a prod override merge into the effective config Compose runs.',
          caption:
            'Figure 7.3 — Base file + override merge into the effective config.',
        },
        code: {
          language: 'bash',
          code: `docker compose up -d                         # base + local override if present
docker compose -f compose.yaml -f compose.prod.yaml up -d  # explicit prod merge
docker compose --profile debug up -d          # optional debug services too`,
        },
        callout: {
          kind: 'warn',
          title: '`down -v` deletes volumes',
          body: [
            '**`docker compose down`** stops and removes containers and the default network. Add **`-v`** and named volumes such as `notes-data` go too. Use it when you mean to wipe data — not as everyday cleanup.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'The stack runs as a unit on one host (**Figure 7.1**–**7.3**). Next is sharing `my-api:v1.4` through a **registry**: tags that move, digests that do not, and rolling back by running a known-good image again.',
        ],
      },
    ],
    takeaways: [
      'Compose turns `web`, `notes-db`, networks, and volumes into **one reviewed file**.',
      'Use **`depends_on` + `service_healthy`** so dependents wait for a real ready signal.',
      'Merge **overrides** / **profiles** / **`.env`** for dev vs prod instead of forking the whole file.',
      '`down -v` deletes volumes — treat it as intentional data loss.',
    ],
    relatedLabsIntro:
      'Compose a small stack, wait for healthy dependencies, then split dev and prod with overrides.',
    relatedLabs: [
      {
        challengeId: 'docker-14-compose-the-order-stack',
        label: 'Compose the Order Stack',
      },
      {
        challengeId: 'docker-15-start-the-stack-in-the-right-order',
        label: 'Start the Stack in the Right Order',
      },
      {
        challengeId: 'docker-16-dev-and-prod-from-one-compose-file',
        label: 'Dev and Prod from One Compose File',
      },
    ],
  },
  {
    id: 'registries-tags-and-rollbacks',
    slug: 'registries-tags-and-rollbacks',
    trackId: 'B8',
    eyebrow: '',
    title: 'Registries, Tags, and Rollbacks',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-17-push-and-pin-with-a-private-registry',
    lede:
      'B7 runs `web` and `notes-db` as a unit on one host. An image that only lives on that host helps only that host. A **registry** is how the team shares `my-api:v1.4`; **tags** are how humans point at builds; **digests** are how machines pin exact bytes. This post is push and pull, why tags move (**Figure 8.1**), and how rollback is just running a known-good image again (**Figure 8.2**).',
    sections: [
      {
        id: 'what-a-registry-is',
        title: 'What a registry is',
        body: [
          'A registry stores image layers and metadata so any engine that can authenticate can **pull** them. Docker Hub is the default public one; companies run private registries for their own images. The name you type is four pieces glued together:',
        ],
        bulletsAs: 'letters',
        bullets: [
          '**a. Host:** `registry.example.com` (omit it and Docker assumes Docker Hub).',
          '**b. Namespace:** `team` — who owns the repository.',
          '**c. Repository:** `my-api` — the image name.',
          '**d. Tag:** `v1.4` — a human label after the colon.',
        ],
        code: {
          language: 'bash',
          code: `docker login registry.example.com            # private registry first
docker tag my-api:v1.4 registry.example.com/team/my-api:v1.4
docker push registry.example.com/team/my-api:v1.4
docker pull registry.example.com/team/my-api:v1.4`,
        },
        after: [
          'Treat login credentials like any other deploy secret (B4). Once `my-api:v1.4` is in the registry, any host that can pull can start `web` from the same bytes — until someone moves the tag.',
        ],
      },
      {
        id: 'tags-vs-digests',
        title: 'Tags move; digests do not',
        body: [
          'A **tag** is a movable pointer. Build A ships as `my-api:v1.4`. Next week you push Build B under the **same** tag. The word `v1.4` now means different bytes — the left side of **Figure 8.1**. **`latest`** is only the default tag name — not a promise of newest or best.',
          'A **digest** (`sha256:9f3c…`) identifies exact content. Pinning by digest means every pull gets Build A until you deliberately change the pin — the right side of **Figure 8.1**.',
        ],
        figure: {
          animation: 'docker-tag-vs-digest',
          imageAlt:
            'Re-pushing moves tag v1.4 from build A to build B while the digest stays pinned to build A.',
          caption:
            'Figure 8.1 — Re-push moves the tag. The digest still names the original bytes.',
        },
        code: {
          language: 'bash',
          code: `docker pull registry.example.com/team/my-api:v1.4
docker image inspect --format '{{.RepoDigests}}' \\
  registry.example.com/team/my-api:v1.4       # record sha256:… at release
# pin exact bytes later:
# docker pull registry.example.com/team/my-api@sha256:9f3c…`,
        },
        after: [
          'Release habits that age well: immutable version tags (`v1.4`, then `v1.5` — do not reuse), never deploy `latest`, and keep the previous digest around for the next section.',
        ],
      },
      {
        id: 'rollback',
        title: 'Rollback is run the previous image',
        body: [
          'Ship `v1.5`, put it on `web`, and errors spike. You do not “undo” the container in place. You point the service at the **previous known-good image** — better by the digest you recorded for `v1.4` — and replace the container. Traffic recovers when the old bits are running again — **Figure 8.2**.',
        ],
        figure: {
          animation: 'docker-rollback',
          imageAlt:
            'Bad v1.5 running on web, then repoint to v1.4 digest, replace web, traffic recovers.',
          caption:
            'Figure 8.2 — Bad release → pin a known-good digest → replace `web`.',
        },
        code: {
          language: 'bash',
          code: `docker pull registry.example.com/team/my-api@sha256:9f3c…  # known-good v1.4
docker rm -f web
docker run -d --name web \\
  registry.example.com/team/my-api@sha256:9f3c…            # replace, do not patch`,
        },
        callout: {
          kind: 'idea',
          title: 'Keep the previous digest',
          body: [
            'If every deploy overwrites the only tag you have, rollback has nowhere to go (**Figure 8.1**). Record the digest you shipped (CI output, release notes) so the previous good image is one pull away (**Figure 8.2**).',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Images move safely between machines (**Figure 8.1**, **Figure 8.2**). Next is living on a **shared host**: restart policies that match the job, memory and CPU limits so one container cannot starve the others, and hardening beyond non-root.',
        ],
      },
    ],
    takeaways: [
      'A **registry** stores and serves image layers; **push** / **pull** move them between engines.',
      '**Tags move**; **digests** pin exact bytes — do not deploy `latest`.',
      '**Rollback** means run a previous known-good image and replace containers.',
      'Record digests at release time so the previous good build stays reachable.',
    ],
    relatedLabsIntro:
      'Push and pin through a private registry, then practice rolling back to a known-good image.',
    relatedLabs: [
      {
        challengeId: 'docker-17-push-and-pin-with-a-private-registry',
        label: 'Push and Pin with a Private Registry',
      },
      {
        challengeId: 'docker-18-roll-back-a-bad-release',
        label: 'Roll Back a Bad Release',
      },
    ],
  },
  {
    id: 'running-safely-on-a-shared-host',
    slug: 'running-safely-on-a-shared-host',
    trackId: 'B9',
    eyebrow: '',
    title: 'Running Safely on a Shared Host',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-19-restart-policies-that-match-the-job',
    lede:
      'Several teams’ containers often share one kernel and one disk. Without limits and policy, one runaway process becomes everyone’s outage. This post is restart policies, memory and CPU ceilings, and the hardening steps that shrink what a broken container can do.',
    sections: [
      {
        id: 'restart-policies',
        title: 'Restart policies that match the job',
        body: [
          'A batch job that exits 0 should stay down. A long-running API that crashes should come back. Docker’s **restart policy** encodes that:',
        ],
        bullets: [
          '**`no`** — never restart (default).',
          '**`on-failure[:N]`** — restart only on non-zero exit, optionally capped.',
          '**`unless-stopped`** — restart on failure and after daemon reboot, unless you stopped it yourself.',
          '**`always`** — always restart, including after you stopped it, once the daemon is up.',
        ],
        figure: {
          animation: 'docker-restart-policies',
          imageAlt:
            'Crash timelines for different restart policies, including after manual stop and daemon restart.',
          caption:
            'Match the policy to the job: batch stays down; APIs come back; know what happens after you stop it.',
        },
        after: [
          'Pick the policy on purpose. `always` on a one-shot migration job is how you get a crashloop that surprises you after a reboot.',
        ],
      },
      {
        id: 'memory-cpu',
        title: 'Memory and CPU limits',
        body: [
          'Without a memory ceiling, one container can push the host into swapping or an OOM storm that kills neighbours. **`--memory`** (and Compose `mem_limit`) caps the cgroup. When the process goes past soft handling, the kernel OOM-kills it — often exit **137** (128 + SIGKILL).',
          'CPU limits (`--cpus`, CPU quotas) throttle rather than kill: the container slows down instead of starving every other process. **`docker stats`** is the live view of what each container is actually using.',
        ],
        figure: {
          animation: 'docker-memory-limit-oom',
          imageAlt:
            'Left: no memory limit — one container starves neighbours. Right: a limit OOM-kills that container with exit 137 while others stay up.',
          caption:
            'No limit: one hog hurts everyone. A limit contains the blast to exit 137.',
        },
        code: {
          language: 'bash',
          code: `docker run -d --name web --memory 384m --cpus 1.0 my-api:v4.2.0
docker stats --no-stream`,
        },
      },
      {
        id: 'hardening',
        title: 'Least privilege beyond non-root',
        body: [
          'Non-root (B3) is the first ring. Next rings shrink what even that user can do: **`--cap-drop ALL`** and add back only what you need, **`--read-only`** root filesystem with a tmpfs for scratch paths, and **`--security-opt no-new-privileges`**. Avoid **`--privileged`** unless you are deliberately giving the container near-host power — it undoes most of the fence.',
        ],
        figure: {
          animation: 'docker-hardening-rings',
          animate: false,
          imageAlt:
            'Hardening rings from non-root outward: dropped capabilities, read-only rootfs, no-new-privileges.',
          caption:
            'Non-root → drop caps → read-only rootfs → no-new-privileges.',
        },
        callout: {
          kind: 'warn',
          title: 'Privileged is a big door',
          body: [
            '`--privileged` grants all capabilities and relaxes device cgroup limits. Prefer naming the exact capability you need. If you cannot explain why privileged is required, it is not required.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Policies and limits keep neighbours safe. Next is day-2 life on the host: log rotation so disks do not fill, pruning safely, reading exit codes, and a calm path through a crashloop.',
        ],
      },
    ],
    takeaways: [
      'Choose a **restart policy** that matches the job — batch vs long-running vs “come back after reboot.”',
      'Set **memory** (and CPU) limits so one container cannot starve the host; exit **137** often means OOM kill.',
      'Harden in rings: **non-root**, **cap-drop**, **read-only**, **no-new-privileges**.',
      'Avoid **`--privileged`** unless you can name the reason.',
    ],
    relatedLabsIntro:
      'Set restart policies, apply memory and CPU limits, then lock a service down beyond non-root.',
    relatedLabs: [
      {
        challengeId: 'docker-19-restart-policies-that-match-the-job',
        label: 'Restart Policies That Match the Job',
      },
      {
        challengeId: 'docker-20-memory-and-cpu-limits',
        label: 'Memory and CPU Limits',
      },
      {
        challengeId: 'docker-21-lock-down-payment-handler',
        label: 'Lock Down Payment Handler',
      },
    ],
  },
  {
    id: 'day-2-troubleshooting',
    slug: 'day-2-troubleshooting',
    trackId: 'B10',
    eyebrow: '',
    title: 'Day-2 Troubleshooting',
    showBlogStamp: true,
    gatedByChallengeId: 'docker-22-keep-container-logs-from-filling-the-disk',
    lede:
      'The host that ran fine on day one fills its disk on day thirty, crashloops after a bad config, and leaves exit codes that look like noise until you learn to read them. This post is log rotation, disk pressure, exit codes, and a calm crashloop triage path.',
    sections: [
      {
        id: 'logs-and-disk',
        title: 'Logs and the disk they fill',
        body: [
          'Default logging (`json-file` or `local`) writes to the host. Without **rotation** (`max-size`, `max-file`, or a daemon default), a chatty container fills `/var/lib/docker` and then everything else fails in confusing ways.',
          '**`docker system df`** shows where space went: images, containers, volumes, build cache. Prune dangling images and build cache when you mean to; be careful with volumes — that is often real data.',
        ],
        figure: {
          animation: 'docker-disk-fill',
          imageAlt:
            'Left: unbounded logs, dangling images, and build cache fill the disk. Right: rotation and pruning keep usage under a cap.',
          caption:
            'Unbounded logs and cache fill the disk. Rotation and deliberate prune keep a ceiling.',
        },
        code: {
          language: 'bash',
          code: `docker system df
docker builder prune
docker image prune
# careful: docker volume prune`,
        },
      },
      {
        id: 'exit-codes',
        title: 'Exit codes worth memorising',
        body: [
          'The container’s exit code is often the shortest path to “what happened.” A few show up constantly:',
        ],
        table: {
          headers: ['Code', 'Usual meaning'],
          rows: [
            ['`0`', 'Main process exited cleanly'],
            ['`1`', 'Application error'],
            ['`125`', 'Docker daemon failed to run the container'],
            ['`126`', 'Command found but not executable'],
            ['`127`', 'Command not found'],
            ['`137`', 'SIGKILL — often OOM (`128 + 9`)'],
            ['`143`', 'SIGTERM (`128 + 15`) — often a graceful stop'],
          ],
        },
        after: [
          'Pair the code with `docker logs` and `docker inspect .State` before you guess. 137 after you set a memory limit is a different story from 137 after a manual `kill`.',
        ],
      },
      {
        id: 'crashloop-triage',
        title: 'Crashloop triage',
        body: [
          'A container that starts, exits, and restarts (especially with `always` / `on-failure`) is a crashloop. Stay calm and walk a fixed path: list with **`ps -a`**, read **exit code**, read **logs**, **`inspect`** state and error, then if needed **`docker run` with an overridden entrypoint** (`--entrypoint sleep` or a shell) so you can look around without the app crashing the container on boot.',
        ],
        figure: {
          animation: 'docker-crashloop-triage',
          imageAlt:
            'Restart loop leads through exit code, logs, inspect, overridden entrypoint, then fix.',
          caption:
            'Loop → exit code → logs → inspect → override entrypoint → fix.',
        },
        callout: {
          kind: 'tip',
          title: 'A calm incident order',
          body: [
            'Stop the bleeding (limit restarts or scale off the bad task), capture evidence (logs, inspect, image digest), fix forward or roll back to a known-good image (B8), then prune only what you understand. Guessing with `prune -a` mid-incident makes a disk problem into a data problem.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'Where you are now',
        body: [
          'You can explain a container from the process up, build and harden images, pass config safely, persist data, network services, compose a stack, ship through a registry, and recover when day-2 goes wrong. The labs on this track turn each of those ideas into muscle memory on a real host.',
        ],
      },
    ],
    takeaways: [
      'Rotate **logs** and watch **`docker system df`** before the disk hits 100%.',
      'Prune images and build cache deliberately; treat **volumes** as data.',
      'Read **exit codes** with logs and inspect — 137 and 143 are signals in disguise.',
      'Crashloop triage is a path: **ps → code → logs → inspect → override entrypoint**.',
    ],
    relatedLabsIntro:
      'Keep logs from filling the disk, reclaim space safely, rescue a crashloop, then work an incident end to end.',
    relatedLabs: [
      {
        challengeId: 'docker-22-keep-container-logs-from-filling-the-disk',
        label: 'Keep Container Logs from Filling the Disk',
      },
      {
        challengeId: 'docker-23-docker-disk-full-on-the-order-box',
        label: 'Docker Disk Full on the Order Box',
      },
      {
        challengeId: 'docker-24-rescue-a-crashlooping-container',
        label: 'Rescue a Crashlooping Container',
      },
      {
        challengeId: 'docker-25-order-stack-incident',
        label: 'Order Stack Incident',
      },
    ],
  },
];

export function getDockerReading(slug: string | null | undefined): K8sReading | null {
  if (!slug) return null;
  return DOCKER_READINGS.find((r) => r.slug === slug || r.id === slug) || null;
}

/** Readings inserted at the start of the Docker track (before lab 0). */
const DOCKER_READINGS_BEFORE_LABS = ['what-a-container-really-is'] as const;

/** Readings inserted immediately after a given challenge id. */
const DOCKER_READINGS_AFTER_CHALLENGE: Record<string, string[]> = {
  'docker-00-first-container-on-the-order-box': ['run-inspect-and-manage-containers'],
  'docker-02-inspect-and-manage-payment-handler': ['dockerfiles-layers-and-cache'],
  'docker-04-fast-rebuilds-and-a-clean-image': ['images-that-behave-in-production'],
  'docker-07-health-check-for-order-processor': ['config-and-secrets'],
  'docker-09-keep-the-payment-key-out-of-the-image': ['where-container-data-lives'],
  'docker-11-live-templates-with-bind-mounts-and-tmpfs': ['container-networking'],
  'docker-13-publish-only-the-ports-you-need': ['compose-the-stack'],
  'docker-16-dev-and-prod-from-one-compose-file': ['registries-tags-and-rollbacks'],
  'docker-18-roll-back-a-bad-release': ['running-safely-on-a-shared-host'],
  'docker-21-lock-down-payment-handler': ['day-2-troubleshooting'],
};

/** Ordered mixed roadmap for the DevOps Docker panel: readings + challenges. */
export function listDockerTrackItems(): K8sTrackItem[] {
  const panel = PLAY_DOMAINS.find((d) => d.id === 'devops-engineer')?.panels.find(
    (p) => p.id === 'docker',
  );
  const items: K8sTrackItem[] = DOCKER_READINGS_BEFORE_LABS.map((readingId) => ({
    type: 'reading',
    id: `reading:${readingId}`,
    readingId,
  }));
  for (const challengeId of panel?.challengeIds ?? []) {
    items.push({ type: 'challenge', id: `challenge:${challengeId}`, challengeId });
    for (const readingId of DOCKER_READINGS_AFTER_CHALLENGE[challengeId] ?? []) {
      items.push({ type: 'reading', id: `reading:${readingId}`, readingId });
    }
  }
  return items;
}
