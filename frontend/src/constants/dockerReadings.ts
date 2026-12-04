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
            'Hand-built machines drift one layer at a time. Packing the whole stack once means every machine runs the same bytes.',
        },
        after: [
          'The fix is to stop rebuilding the stack on every machine. Build it **once**, freeze it into a single artifact, and ship that artifact everywhere. Then you need a way to run that frozen stack on a host without it clashing with whatever else lives there. Those two pieces are the **image** and the **container**.',
        ],
      },
      {
        id: 'a-container-is-a-process',
        title: 'A container is a process with its own view',
        body: [
          'It is tempting to picture a container as a tiny computer. It is not. Run `ps` on the host and your containerised app shows up in the process list next to `sshd` and `cron`, with an ordinary PID, sharing the same kernel as everything else.',
          'What makes it a container is what that process is **allowed to see**. When Docker starts it, the Linux kernel hands the process a private view of a few things that are normally shared by the whole machine:',
        ],
        bullets: [
          '**Files.** Its `/` is the filesystem from the image, not the host’s disk. It cannot see `/home` or `/etc` on the host.',
          '**Network.** It gets its own network interface, its own IP and its own ports. Two containers can both listen on port 8000 without fighting.',
          '**Processes.** It sees only itself and its children. Inside, your app is **PID 1**; on the host it is PID 48213 or similar.',
          '**Limits.** It can be capped at, say, 512 MB of memory and one CPU, so it cannot starve its neighbours.',
        ],
        figure: {
          animation: 'docker-container-process',
          imageAlt:
            'A Linux host process list with sshd, cron and my-api. A fence draws around my-api, and a side panel lights up what my-api sees: its own root filesystem, its own network, itself as PID 1, and memory and CPU limits.',
          caption:
            'Same kernel, same process list on the host. The fence is only around what the process can see and use.',
        },
        after: [
          'The kernel features behind this are called **namespaces** (each one gives a private view: mount, network, PID, hostname, users) and **cgroups** (which meter and limit CPU, memory and I/O). You will rarely touch them directly. Docker sets them up for you every time it starts a container.',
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
          'An **image** is the frozen stack: a read-only filesystem (base OS files, runtime, libraries, your code) plus a little metadata, such as which command to run by default, which environment variables to set and which port the app uses. It is built in **layers**, one per build step, and nothing about it changes once built.',
          'A **container** is one run of an image. Docker takes the image’s read-only layers, puts a thin **writable layer** on top for anything the process writes, wraps it in the private views from the previous section, and starts the default command. Start the same image three times and you get three containers that share the same read-only layers but each have their own writable layer and their own process.',
          'If you have written code with classes, the analogy is close: the image is the class, a container is an instance. Delete a container and its writable layer goes with it; the image is untouched and ready to start another.',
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
          'A **virtual machine** solves a similar problem in a heavier way. A hypervisor pretends to be hardware, and each VM boots its **own operating system**, kernel included, on top of it. Five VMs means five kernels, five boot sequences and five sets of OS memory before any app runs.',
          'Containers skip that layer. There is one kernel, the host’s, and each container is a fenced process on it. Starting one is about as fast as starting the program itself, and you can fit far more of them on the same machine.',
        ],
        figure: {
          animation: 'docker-vm-vs-container',
          imageAlt:
            'Left: VMs each carry a guest OS and kernel on a hypervisor and take a long time to boot. Right: containers share the host kernel and start almost instantly.',
          caption:
            'A VM boots a whole operating system; a container just starts a process on the kernel that is already running.',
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
          'Docker is not one program. The **`docker`** command you type is a **client**. It does no container work itself; it sends your request over a local socket to the **engine**, a background service called **`dockerd`**, which does the real work with help from lower-level pieces (`containerd` and `runc`).',
          'Follow one command through the machine. You type `docker run -d --name web my-api:v4.2.0`. The client turns that into an API call to the engine. The engine checks its local image store; if `my-api:v4.2.0` is missing, it pulls the layers it does not already have from the **registry**. Then it creates the container: writable layer, namespaces, cgroup limits. Finally it starts the image’s default command as the container’s main process, and the client prints the new container’s ID.',
        ],
        figure: {
          animation: 'docker-run-under-the-hood',
          imageAlt:
            'A terminal runs docker run. Beside it, four steps light up in order: the client calls the engine over the socket, the engine pulls missing layers from the registry, it creates the container with a writable layer and limits, and it starts the main process as PID 1.',
          caption:
            'One command, four stops: client, engine, registry if the image is missing, then a fenced process on the host.',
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
        label: 'First Container on the Order Box',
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
      'B0 left you with a map: an image is a frozen stack, a container is a fenced process, and the engine does the work. This post is the everyday loop you run on that map — start a container, see what is alive, read what happened when it stopped, peek inside, and clean up without throwing away the evidence.',
    sections: [
      {
        id: 'lifecycle',
        title: 'A container walks four states',
        body: [
          'Because a container is a process, it has a short life cycle you can name. **`docker run`** is really two steps glued together: **create** a container from an image, then **start** its main process. While that process is up, the container is **running**. When the process exits — on its own, or because you asked it to stop — the container is **exited**. It still has a name, a writable layer, and its logs. Only **`docker rm`** deletes those.',
          'That last step is where beginners lose the trail. An exited container looks “gone” in a casual `docker ps`, but the ticket is still on the desk with the notes attached. Shred the ticket (`rm`) and the notes go with it.',
        ],
        figure: {
          animation: 'docker-lifecycle',
          imageAlt:
            'Four states light up in order: created, running, exited with a logs chip still present, then removed where the name and logs are gone.',
          caption:
            'Created → running → exited → removed. Logs survive the stop; `docker rm` deletes them with the container.',
        },
        after: [
          'Once you see the four states, the rest of this post is just the tools for each one: how to start well, how to list what is there, how to read the notes, how to look inside, and how to ask a process to leave cleanly.',
        ],
      },
      {
        id: 'start-well',
        title: 'Start well: the flags that change the first minute',
        body: [
          'A bare **`docker run IMAGE`** often looks like nothing happened. Many images’ default commands exit at once — a shell that finishes, a help text that prints and quits. The container did start; then it exited. The flags below are the ones that make the first minute make sense.',
        ],
        bullets: [
          '**`-d`** detaches: the prompt returns while the main process keeps running.',
          '**`--name`** picks a stable name instead of a random one you will never type twice.',
          '**Anything after the image** replaces the image’s default command for this run.',
          '**`--rm`** deletes the container the moment it exits — handy for one-shots when you do not need the logs later.',
        ],
        code: {
          language: 'bash',
          code: `docker run -d --name notes alpine:3.20 sleep infinity
docker run --name hello-once alpine:3.20 echo "ready"
docker rm -f notes hello-once`,
        },
        callout: {
          kind: 'warn',
          title: 'No main process, no running container',
          body: [
            '**`docker run alpine:3.20`** with no command looks empty because the default shell exits immediately. Check **`docker ps -a`** before assuming Docker failed. The container is there — in the exited state.',
          ],
        },
        after: [
          'A name stays taken until you remove the container, even if it never ran. When “name already in use” appears, look with `ps -a` and free the name with `rm` (or `rm -f` to stop and remove in one step).',
        ],
      },
      {
        id: 'see-what-is-there',
        title: 'See what is there: ps, logs, inspect',
        body: [
          '**`docker ps`** shows running containers. **`docker ps -a`** adds the exited ones. That single flag is the difference between “nothing is here” and “something finished (or crashed) and left a trail.”',
          '**`docker logs`** works on stopped containers. When a batch job finished or a service crashed, read the evidence before you clean up. **`docker logs -f`** follows like `tail -f` while something is still running.',
          '**`docker inspect`** prints the full JSON story: state, exit code, image, mounts, env, network. Pipe through **`--format`** when you only need one field — status and exit code are usually enough to decide what to open next.',
        ],
        code: {
          language: 'bash',
          code: `docker ps -a --filter name=old-batch
docker logs old-batch
docker inspect -f '{{.State.Status}} {{.State.ExitCode}}' old-batch`,
        },
        after: [
          'Treat an exited container like a closed ticket with the notes still attached. Read the notes (`logs`, `inspect`) before you shred the ticket (`rm`).',
        ],
      },
      {
        id: 'run-vs-exec',
        title: 'Run makes a new container; exec joins one',
        body: [
          'Two commands look similar and do opposite jobs. **`docker run`** always creates a **new** container from an image — a fresh writable layer and a new main process. **`docker exec`** runs an extra process **inside** a container that is already running. It does not invent a second container, and it does not replace the main process.',
          'The usual reason to exec is a shell: look around, check a file, confirm what the process can see. The main app stays PID 1; your shell is just another process in the same fence.',
        ],
        figure: {
          animation: 'docker-run-vs-exec',
          imageAlt:
            'Left: docker run takes an image and creates a new container with its own writable layer. Right: docker exec adds a shell process inside an existing running container while the main process stays PID 1.',
          caption:
            '`run` makes a new instance from the image. `exec` adds a process inside a container that already exists.',
        },
        code: {
          language: 'bash',
          code: `docker exec -it notes sh
# -i keep stdin open · -t allocate a terminal
hostname
exit`,
        },
        after: [
          'Use exec to debug a live container. Use run when you want a fresh instance — or when the container is already gone and you need to start again from the image.',
        ],
      },
      {
        id: 'stop-vs-kill',
        title: 'Ask politely, then force: stop vs kill',
        body: [
          'On Linux you already know **SIGTERM** and **SIGKILL**. Docker maps them to two commands. **`docker stop`** sends SIGTERM to the main process, waits a grace period (default **10 seconds**), then SIGKILL if the process is still alive. **`docker kill`** sends SIGKILL immediately — no chance to flush buffers or finish a request.',
          'Prefer **stop** in normal operations. Reach for **kill** only when a process is wedged and you already accept that in-flight work may be lost. **`docker start`** can bring an exited container back without creating a new one — same name, same writable layer, same logs so far.',
        ],
        code: {
          language: 'bash',
          code: `docker stop notes
docker start notes
docker kill notes`,
        },
        callout: {
          kind: 'tip',
          title: 'Grace period is a contract',
          body: [
            'Apps that shut down cleanly need to handle SIGTERM. If the process ignores it, Docker always ends at SIGKILL after the wait. You will see this again when we talk about PID 1 and exec-form CMD in a later reading.',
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
          code: `docker ps -a
docker rm hello-once notes
docker images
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
          'You can start, list, inspect, debug, stop, and remove containers. Next comes packaging **your** app: a Dockerfile as the recipe, layers as the frozen steps, and the build cache that decides whether a rebuild takes one second or five minutes.',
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
        label: 'Run Order-svc in a Container',
      },
      {
        challengeId: 'docker-02-inspect-and-manage-payment-handler',
        label: 'Inspect and Manage Payment Handler',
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
      'Running other people’s images is half the job. The other half is packaging **your** app so anyone — you next month, a teammate, a CI runner — can rebuild the same image from the same recipe. This post is that recipe: the Dockerfile, the layers it freezes, and the cache that makes rebuilds cheap when you order the steps well.',
    sections: [
      {
        id: 'why-a-dockerfile',
        title: 'Why write a recipe instead of committing a container?',
        body: [
          'You could start a container, install packages by hand, copy code in, and **`docker commit`** the result into an image. It works once. Then nobody knows what is inside, which versions you installed, or how to rebuild it when the base image changes.',
          'A **Dockerfile** writes the packaging down as code. It lives next to the source, gets reviewed like code, and **`docker build`** produces the same image from it every time. The next sections are what the instructions mean, how they become layers, and why the order of those layers decides whether a rebuild takes one second or five minutes.',
        ],
      },
      {
        id: 'instructions',
        title: 'The instructions you will actually use',
        body: [
          'A typical small API needs only a handful of lines. Each line is an instruction; most of them add a **layer** to the image.',
        ],
        code: {
          language: 'dockerfile',
          code: [
            'FROM python:3.12-slim',
            'WORKDIR /app',
            'COPY requirements.txt .',
            'RUN pip install --no-cache-dir -r requirements.txt',
            'COPY app.py .',
            'ENV APP_VERSION=v1.3',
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
          'Think of the image as a stack of read-only snapshots. `FROM` is the bottom. Each `RUN` or `COPY` adds another layer on top. When you start a container, Docker puts a thin **writable layer** above the stack for anything the process writes. Delete the container and that writable layer goes with it; the image layers stay.',
        ],
        figure: {
          animation: 'docker-layer-stack',
          imageAlt:
            'Dockerfile lines stack into read-only image layers from FROM up through COPY app.py; a writable layer labeled container sits on top.',
          caption:
            'Build freezes read-only layers. A running container adds one writable layer on top — and that layer dies with the container.',
        },
        after: [
          'Because layers are cached and shared, two containers from the same image do not duplicate the whole filesystem. They share the read-only stack and each keep their own writable top.',
        ],
      },
      {
        id: 'cache-order',
        title: 'Order decides what the cache can save',
        body: [
          'On the next build, Docker reuses a cached layer only if that instruction **and every instruction before it** are unchanged. The first changed step, and every step after it, runs again.',
          'That is why order matters. Copy the file that rarely changes (`requirements.txt`) and install dependencies **before** copying the code that changes all the time. Edit `app.py` and only the last layer rebuilds. Copy the code first, then install, and every edit reinstalls every package.',
        ],
        figure: {
          animation: 'docker-cache-bust',
          imageAlt:
            'Left: code copied before dependencies — editing app.py rebuilds every layer in red. Right: dependencies first — only the last COPY of app.py rebuilds in green.',
          caption:
            'Code-first ordering busts the cache on every edit. Deps-first keeps the expensive layers cached.',
        },
        callout: {
          kind: 'tip',
          title: 'Clean up in the same layer',
          body: [
            'Package managers leave caches behind. Chain install and cleanup in **one** `RUN` (`apt-get update && apt-get install … && rm -rf /var/lib/apt/lists/*`). A later `RUN rm …` cannot shrink earlier layers — the bytes are already frozen underneath.',
          ],
        },
      },
      {
        id: 'multi-stage',
        title: 'Build fat, ship slim: multi-stage',
        body: [
          'Compilers, test tools, and download caches are useful at **build** time and wasteful in the image you run. A **multi-stage** Dockerfile uses more than one `FROM`. The first stage builds the artifact; a later stage starts from a slim base and **`COPY --from=`** only what you need to run.',
        ],
        figure: {
          animation: 'docker-multistage',
          animate: false,
          imageAlt:
            'A fat builder stage with compilers and caches on the left; an arrow copies only the binary into a slim runtime image on the right.',
          caption:
            'Build in a fat stage. Copy only the artifact into a slim runtime image.',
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
          'The final image never held the compiler. Smaller images pull faster, start faster, and give attackers less to find.',
        ],
      },
      {
        id: 'build-run-replace',
        title: 'Build, run, replace',
        body: [
          'Images are immutable. A running container keeps the image it was started from, even if you rebuild under the same tag. Shipping a change is always the same loop: build a new image, remove the old container, start a new one from the new image.',
        ],
        code: {
          language: 'bash',
          code: `docker build -t acme/my-api:1.3 .
docker rm -f web
docker run -d --name web -p 8081:8000 acme/my-api:1.3
docker history acme/my-api:1.3`,
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'You can write a recipe, keep the cache happy, and ship a slim image. Next is making that image behave well when something stops it: PID 1 and signals, running as non-root, and a health check that means “the app works,” not just “the process is up.”',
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
        label: 'Write a Dockerfile for Order-svc',
      },
      {
        challengeId: 'docker-04-fast-rebuilds-and-a-clean-image',
        label: 'Fast Rebuilds and a Clean Image',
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
      'An image that builds and starts is not finished. Production asks three more questions: does the app hear **stop**, does it run as a **non-root** user, and can Docker tell **healthy** from merely **alive**? This post answers those three.',
    sections: [
      {
        id: 'why-it-runs-isnt-enough',
        title: 'Why “it runs” is not enough',
        body: [
          'B2 left you able to build and replace an image. On a laptop that is often enough. On a shared host, three quiet failures show up next: a stop that waits ten seconds and then kills mid-request, a process that owns every file as root, and a container that looks Up while the app inside is hung.',
          'None of those are Docker bugs. They are choices in how the image’s main process is started, which user it runs as, and whether anyone asks the app if it still works. The rest of this post takes those choices one at a time.',
        ],
      },
      {
        id: 'pid1-and-signals',
        title: 'PID 1 must hear SIGTERM',
        body: [
          'You already know from B1 that **`docker stop`** sends **SIGTERM**, waits, then **SIGKILL**. That signal goes to **PID 1** inside the container — the main process.',
          'How you write `CMD` decides who PID 1 is. **Exec form** is a JSON list: `CMD ["python", "app.py"]`. Docker starts `python` directly as PID 1, so SIGTERM reaches the app and it can drain requests and exit. **Shell form** is a plain string: `CMD python app.py`. Docker starts `/bin/sh -c "…"`, so **`sh` is PID 1** and the app is its child. Many shells ignore SIGTERM; Docker waits the grace period, then SIGKILLs everything mid-request.',
        ],
        figure: {
          animation: 'docker-pid1-signals',
          imageAlt:
            'Left: shell-form CMD — sh is PID 1, ignores SIGTERM, timer hits 10s, SIGKILL mid-request. Right: exec-form CMD — app is PID 1, drains, exits 0.',
          caption:
            'Shell form: sh eats SIGTERM and you get a hard kill. Exec form: the app hears stop and exits cleanly.',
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
          '**`ENTRYPOINT`** and **`CMD`** work together: entrypoint is the fixed binary, cmd is the default arguments. Prefer exec form for both. Anything you pass after the image name on `docker run` replaces `CMD`, not `ENTRYPOINT`.',
        ],
        callout: {
          kind: 'tip',
          title: 'Grace period is still a contract',
          body: [
            'Exec form only delivers the signal. The app still has to handle SIGTERM — finish in-flight work, flush, exit. If it ignores the signal, Docker still ends at SIGKILL after the wait.',
          ],
        },
      },
      {
        id: 'non-root',
        title: 'Run as someone other than root',
        body: [
          'By default many images run as **root** inside the container. That is convenient for installs at build time and dangerous at run time: a bug or breakout starts with the highest privilege the container has.',
          'The fix is a **`USER`** instruction (or `docker run --user`) after the files are in place. Create a dedicated user in the Dockerfile, **`COPY --chown=`** so that user owns the app files, then switch. Ports below **1024** still need root to bind unless you use a higher port or a capability — prefer listening on 8000 and publishing it on the host.',
        ],
        code: {
          language: 'dockerfile',
          code: [
            'RUN useradd --create-home --uid 10001 appuser',
            'COPY --chown=appuser:appuser app.py /app/',
            'USER appuser',
            'CMD ["python", "/app/app.py"]',
          ].join('\n'),
        },
        after: [
          'If the process cannot write where it needs to, fix ownership at build time — do not switch back to root to paper over it. A later reading covers dropping capabilities and a read-only root filesystem; non-root is the first and biggest step.',
        ],
      },
      {
        id: 'healthcheck',
        title: 'Alive is not healthy',
        body: [
          'Docker already knows whether the **main process** is up. That is not the same as “the app answers.” A hung worker, a wedged event loop, or a dependency that never connected can leave the process alive and the service useless.',
          'A **`HEALTHCHECK`** runs a small command inside the container on a schedule. Exit **0** means healthy; non-zero means unhealthy. `docker ps` then shows `(healthy)` or `(unhealthy)`, and Compose can wait for a dependency to be healthy before starting the next service.',
        ],
        figure: {
          animation: 'docker-health-states',
          imageAlt:
            'Left: process Up with no probe while the app is hung. Right: healthcheck ticks move starting → healthy → unhealthy when probes fail.',
          caption:
            'Without a probe, Up only means the process exists. With a HEALTHCHECK, Docker tracks starting → healthy → unhealthy.',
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
            'Slim images often lack `curl` or `wget`. Use the language runtime already in the image, or a tiny binary you installed on purpose. Adding a fat tool only for health checks undoes the slim base you chose in B2.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Your image now stops cleanly, runs as a normal user, and can say when it is healthy. Next is config and secrets: defaults in the image, overrides at run time, and keeping keys out of layers where `docker history` can still see them.',
        ],
      },
    ],
    takeaways: [
      'Use **exec-form** `CMD` / `ENTRYPOINT` so the app is PID 1 and hears **SIGTERM** on `docker stop`.',
      'Switch to a **non-root** `USER` after files are owned correctly; prefer ports above 1024.',
      'A **HEALTHCHECK** tells Docker the app works — not only that the process is up.',
      'Probe with tools already in the image; slim bases often have no `curl`.',
    ],
    relatedLabsIntro:
      'Run a service as a non-root user, then add a health check so “Up” means the app answers.',
    relatedLabs: [
      {
        challengeId: 'docker-06-run-order-processor-as-non-root',
        label: 'Run Order-svc as Non-Root',
      },
      {
        challengeId: 'docker-07-health-check-for-order-processor',
        label: 'Health Check for Order-svc',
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
      'The same image has to run in more than one place — a laptop, a staging host, production — with different settings and without baking anyone’s keys into the layers. This post is how config gets into a container, which source wins when several conflict, and why “delete the secret in a later layer” is not a delete.',
    sections: [
      {
        id: 'same-image-different-places',
        title: 'Same image, different places',
        body: [
          'An image is supposed to be reusable. The database host, the log level, the feature flag — those change by environment. If you bake them into the image, you need a new build for every place the app runs. If you pass them at **run** time, one image serves them all.',
          'Docker gives you three common knobs for that: **`ENV`** in the Dockerfile (defaults), **`--env-file`** (a file of `KEY=value` lines), and **`-e`** on `docker run` (one-off overrides). The question is not only how to set them — it is which one wins when they disagree.',
        ],
      },
      {
        id: 'precedence',
        title: 'Who wins: image, env file, or -e?',
        body: [
          'Start from the image. **`ENV`** sets a default that travels with every container from that image. An **`--env-file`** overlays a batch of values at start. A plain **`-e KEY=value`** overrides a single key and beats the file. The container sees the merged result — one value per key.',
        ],
        figure: {
          animation: 'docker-config-precedence',
          imageAlt:
            'Three layers of config: image ENV default, then env-file overlay, then -e override; the container finally sees the -e value.',
          caption:
            'Image default → env file → `-e`. The rightmost source wins for each key.',
        },
        code: {
          language: 'bash',
          code: `docker run --rm \\
  --env-file ./staging.env \\
  -e LOG_LEVEL=debug \\
  my-api:v4.2.0`,
        },
        after: [
          'Use the image for safe defaults, an env file for an environment’s batch of settings, and `-e` for the one or two values you are overriding right now. Keep the file out of the image — pass it at run time.',
        ],
        callout: {
          kind: 'warn',
          title: 'Env vars are a poor vault',
          body: [
            'Anything in the environment is easy to read: `docker inspect`, a crash dump, a child process, a debug page. Prefer env vars for non-secret config (hosts, ports, feature flags). Put real secrets in files the process opens at run time — covered next.',
          ],
        },
      },
      {
        id: 'secrets-in-layers',
        title: 'Deleting a secret in a later layer does not delete it',
        body: [
          'A common mistake: `COPY secret.txt /`, use it in a `RUN`, then `RUN rm /secret.txt`. The file is gone from the **final** filesystem view, but it still lives in an **earlier layer**. Anyone with the image can check out that layer — or simply run `docker history` and spot the clue.',
          'Build-time secrets need a path that never writes them into a layer. BuildKit’s **`RUN --mount=type=secret`** mounts the secret for that one command only; it does not land in the image. Runtime secrets belong as **mounted files** (or a secrets manager), not as `ENV` baked at build.',
        ],
        figure: {
          animation: 'docker-secret-in-layers',
          imageAlt:
            'Left: secret copied then removed in a later layer — still readable in an earlier layer. Right: secret mount used only during RUN and never stored in any layer.',
          caption:
            'A later `rm` cannot erase an earlier layer. A secret mount never becomes a layer at all.',
        },
        code: {
          language: 'dockerfile',
          code: [
            '# BuildKit: secret never lands in a layer',
            'RUN --mount=type=secret,id=npmrc \\',
            '    cp /run/secrets/npmrc ~/.npmrc && npm ci && rm ~/.npmrc',
          ].join('\n'),
        },
        callout: {
          kind: 'tip',
          title: 'Check before you push',
          body: [
            'Before an image leaves your machine, skim `docker history` and (for a suspicious build) dive the layers. If a key or token appears anywhere in the history, rebuild the right way — do not just retag and hope.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Config and secrets decide what the process **sees**. Next is where its **writes** go: the writable layer that dies with the container, named volumes that outlive it, bind mounts that share a host folder, and tmpfs that lives only in memory.',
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
      'Configure a service with env files and overrides, then keep a key out of the image layers.',
    relatedLabs: [
      {
        challengeId: 'docker-08-configure-order-processor-with-env-files',
        label: 'Configure Order-svc with Env Files',
      },
      {
        challengeId: 'docker-09-keep-the-payment-key-out-of-the-image',
        label: 'Keep the Payment Key Out of the Image',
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
      'A container’s writable layer is convenient and temporary. Anything the process writes there disappears when you remove the container. This post is the map of where data can live instead — named volumes, bind mounts, and tmpfs — and how to choose among them.',
    sections: [
      {
        id: 'writable-layer-dies',
        title: 'The writable layer dies with the container',
        body: [
          'Every container gets a thin writable layer on top of the image. Logs you forgot to ship, a SQLite file, an uploaded document — if they land only there, **`docker rm`** takes them with the container. Rebuild and replace, and the data is gone.',
          'That is fine for scratch space. It is wrong for anything you would restore after a redeploy. The rest of this post is the three places Docker offers that outlive (or intentionally do not outlive) the container.',
        ],
        figure: {
          animation: 'docker-writable-layer-loss',
          imageAlt:
            'Left: data in the writable layer vanishes after docker rm. Right: a named volume reattaches to the replacement container with the data intact.',
          caption:
            'Writable-layer data dies with `rm`. A named volume reattaches to the next container.',
        },
      },
      {
        id: 'three-places',
        title: 'Three places data can live',
        body: [
          'A **named volume** is managed by Docker. You give it a name; Docker stores it under its own directory on the host. Replace the container, mount the same volume name, and the files are still there. Good default for databases and persistent app data.',
          'A **bind mount** points at a **specific path on the host**. Edits go both ways in real time — useful for live templates or local source during development, risky in production if the host path drifts or permissions disagree.',
          'A **tmpfs** mount lives in memory only. Fast, never written to disk, gone when the container stops. Good for sensitive scratch files or hot caches you do not want on disk.',
        ],
        figure: {
          animation: 'docker-mount-types',
          imageAlt:
            'Three lanes: named volume managed by Docker, bind mount to a live host folder, and tmpfs in RAM that vanishes on stop.',
          caption:
            'Volume: Docker-managed and durable. Bind: live host folder. tmpfs: RAM only.',
        },
        code: {
          language: 'bash',
          code: `docker volume create notes-data
docker run -d --name db -v notes-data:/var/lib/db notes-db:1.2
docker run --rm -v "$PWD/templates:/templates:ro" my-api:v4.2.0
docker run --rm --tmpfs /scratch:size=64m my-api:v4.2.0`,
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
      },
      {
        id: 'permissions-and-backups',
        title: 'Permissions and backups',
        body: [
          'The user inside the container (the `USER` from B3) must be able to read and write the mount. UID mismatches show up as “permission denied” on paths that look fine on the host. Align ownership at build time or set the mount’s permissions deliberately.',
          'Backing up a named volume is a copy out of Docker’s storage: run a one-shot container that mounts the volume and streams a tarball to the host. Restoring is the reverse. Do not assume `docker rm` is undoable if the only copy lived in the writable layer.',
        ],
        callout: {
          kind: 'warn',
          title: '`docker rm -v` deletes anonymous volumes',
          body: [
            'Named volumes you created on purpose stay until you `docker volume rm` them. Anonymous volumes attached with a bare `-v /path` can disappear with `docker rm -v`. Know which kind you mounted before you clean up.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Data has a home. Next is how containers **talk**: the default bridge versus a user-defined network with name-based DNS, and the difference between documenting a port with `EXPOSE` and actually publishing it with `-p`.',
        ],
      },
    ],
    takeaways: [
      'The **writable layer** dies with the container — do not keep real data only there.',
      '**Named volumes** are the default durable store; **bind mounts** share a host path; **tmpfs** is RAM-only.',
      'Match **UID/permissions** between the process and the mount or writes fail quietly.',
      'Know named vs anonymous volumes before you `rm -v`.',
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
      'A container’s network view is fenced — its own interface, its own IP, its own ports. Getting two containers to find each other, and deciding what the outside world may reach, is the next skill. This post is default bridge versus user-defined networks, name-based DNS, and publish versus expose.',
    sections: [
      {
        id: 'what-a-container-sees',
        title: 'What a container sees on the network',
        body: [
          'Inside the fence the process thinks it has a normal network stack: an interface, an IP, a routing table, ports it can bind. Outside, the host and other containers only see what you deliberately connect. Isolation is the default; reachability is something you add.',
        ],
      },
      {
        id: 'bridges-and-dns',
        title: 'Default bridge vs user-defined network',
        body: [
          'Containers on Docker’s **default bridge** can reach each other by **IP**, but not by **name**. You end up hard-coding addresses that change on every recreate.',
          'A **user-defined bridge** adds embedded DNS: attach `my-api` and `notes-db` to the same network and each can resolve the other’s **container name** (or network alias). That is the usual pattern for an app and its database on one host.',
        ],
        figure: {
          animation: 'docker-default-vs-user-bridge',
          imageAlt:
            'Left: default bridge — names fail to resolve, only IPs work. Right: user-defined network — db resolves by name; a container on neither network is unreachable.',
          caption:
            'Default bridge: IPs only. User-defined network: names resolve. Off-network containers stay unreachable.',
        },
        code: {
          language: 'bash',
          code: `docker network create appnet
docker run -d --name notes-db --network appnet notes-db:1.2
docker run -d --name my-api --network appnet my-api:v4.2.0
# inside my-api: notes-db resolves`,
        },
        after: [
          'You can connect or disconnect a running container with `docker network connect` / `disconnect`. A container on no shared network with its peer cannot talk to it, no matter how well you know the IP from earlier.',
        ],
      },
      {
        id: 'publish-vs-expose',
        title: 'EXPOSE documents; -p publishes',
        body: [
          '**`EXPOSE`** in a Dockerfile is documentation. It does not open a hole on the host. **`-p host:container`** (publish) maps a host port to a container port so traffic from outside can arrive.',
          'Where you bind on the host matters. **`0.0.0.0:8080`** (the default) is reachable from other machines. **`127.0.0.1:8080`** is host-only — right for a database you only want local tools to touch. Leaving a DB unpublished on a user-defined network is often better still: the app reaches it by name, the outside world never gets a port.',
        ],
        figure: {
          animation: 'docker-port-publish',
          imageAlt:
            'Outside traffic reaches 0.0.0.0:8080, is limited to the host on 127.0.0.1:8080, and is blocked for an unpublished database.',
          caption:
            '`0.0.0.0` publishes widely; `127.0.0.1` is host-only; unpublished stays internal.',
        },
        code: {
          language: 'bash',
          code: `docker run -d --name web -p 8080:8000 --network appnet my-api:v4.2.0
docker run -d --name db --network appnet notes-db:1.2
# db has no -p: only reachable on appnet`,
        },
        callout: {
          kind: 'tip',
          title: 'Debug from inside the fence',
          body: [
            'When two containers “cannot connect,” exec into one and try the name and port from there (`getent hosts`, a tiny HTTP client). Failures that only appear from the host are often publish mistakes, not app bugs.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Hand-written `docker run` lines do not scale past a couple of services. Next is **Compose**: one file for services, networks, and volumes, start order that waits for healthy, and overrides for dev versus prod.',
        ],
      },
    ],
    takeaways: [
      'Containers are isolated by default; **user-defined networks** add **name-based DNS**.',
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
      'A handful of `docker run` lines works until the fifth flag drifts between environments. **Compose** turns the stack into one file: services, networks, volumes, and how they start. This post is the anatomy of that file, start order that waits for healthy, and how overrides keep dev and prod honest.',
    sections: [
      {
        id: 'why-compose',
        title: 'Why Compose instead of a script of runs?',
        body: [
          'Each `docker run` is a full sentence: image, name, network, mounts, env, publish. Repeat it for three services and you have a shell script that forgets a flag on the third copy. Compose writes the same facts once in YAML. **`docker compose up`** creates the network, volumes, and containers together; **`down`** tears them down as a unit.',
        ],
        figure: {
          animation: 'docker-compose-up',
          imageAlt:
            'Many docker run lines collapse into one compose.yaml; up creates network, volume, and services together.',
          caption:
            'One file replaces a script of runs. `up` brings network, volumes, and services up together.',
        },
      },
      {
        id: 'anatomy',
        title: 'Anatomy of compose.yaml',
        body: [
          'A minimal file names **services** (each roughly one container), optional **volumes**, and optional **networks**. Leave networks out and Compose creates a default project network so service names resolve like the user-defined bridges from B6.',
        ],
        code: {
          language: 'yaml',
          code: [
            'services:',
            '  api:',
            '    image: my-api:v4.2.0',
            '    ports:',
            '      - "8080:8000"',
            '    environment:',
            '      DB_HOST: db',
            '    depends_on:',
            '      db:',
            '        condition: service_healthy',
            '  db:',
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
          'Day-to-day commands: `docker compose up -d`, `ps`, `logs -f`, `down`. Add `-v` to `down` only when you intend to delete the named volumes too.',
        ],
      },
      {
        id: 'depends-healthy',
        title: 'Start order: waiting for healthy',
        body: [
          'Plain **`depends_on`** only waits until the dependency **container has started** — not until the app inside is ready. The API can boot while the database is still initializing and fail its first connections.',
          'Pair `depends_on` with **`condition: service_healthy`** and a **HEALTHCHECK** on the dependency (B3). Compose then waits until the probe passes before starting the dependent service.',
        ],
        figure: {
          animation: 'docker-depends-healthy',
          imageAlt:
            'Left: plain depends_on — app starts while DB boots and errors. Right: service_healthy — app waits until the probe is green.',
          caption:
            'Plain depends_on waits for start. `service_healthy` waits for the probe.',
        },
      },
      {
        id: 'overrides-and-env',
        title: 'Dev and prod from one base file',
        body: [
          'Compose merges files. Keep a base `compose.yaml`, then a `compose.override.yaml` for local binds and debug ports, or an explicit `compose.prod.yaml` you pass with `-f`. **Profiles** gate optional services (`docker compose --profile debug up`). **Interpolation** pulls from a `.env` file next to the compose file for image tags and host ports — still not a place for production secrets.',
        ],
        figure: {
          animation: 'docker-compose-merge',
          animate: false,
          imageAlt:
            'Base compose.yaml plus a prod override merge into the effective config Compose runs.',
          caption:
            'Base file + override merge into the effective config.',
        },
        callout: {
          kind: 'warn',
          title: '`down -v` deletes volumes',
          body: [
            '`docker compose down` stops and removes containers and the default network. Add `-v` and named volumes go too. Use it when you mean to wipe data — not as everyday cleanup.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'The stack runs as a unit on one host. Next is sharing images through a **registry**: tags that move, digests that do not, and rolling back by running a known-good image again.',
        ],
      },
    ],
    takeaways: [
      'Compose turns services, networks, and volumes into **one reviewed file**.',
      'Use **`depends_on` + `service_healthy`** so dependents wait for a real ready signal.',
      'Merge **overrides** / **profiles** for dev vs prod instead of forking the whole file.',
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
      'An image on one machine helps only that machine. A **registry** is how teams share images; **tags** are how humans point at them; **digests** are how machines pin exact bytes. This post is push and pull, why tags move, and how rollback is just running a known-good image again.',
    sections: [
      {
        id: 'what-a-registry-is',
        title: 'What a registry is',
        body: [
          'A registry stores image layers and metadata so any engine that can authenticate can **pull** them. Docker Hub is the default public one; companies run private registries for their own images. The name you type — `registry.example.com/team/my-api:v4.2.0` — is host, namespace, repository, and tag.',
        ],
        code: {
          language: 'bash',
          code: `docker tag my-api:v4.2.0 registry.example.com/team/my-api:v4.2.0
docker push registry.example.com/team/my-api:v4.2.0
docker pull registry.example.com/team/my-api:v4.2.0`,
        },
        after: [
          'Private registries need `docker login` first. Treat the credentials like any other deploy secret.',
        ],
      },
      {
        id: 'tags-vs-digests',
        title: 'Tags move; digests do not',
        body: [
          'A **tag** is a movable pointer. Push a new build as `v4.2.0` again and the tag now means different bytes. **`latest`** is only the default tag name — not a promise of newest or best.',
          'A **digest** (`sha256:…`) identifies exact content. Pinning by digest means every pull gets the same layers until you deliberately change the pin. Release habits that age well: immutable version tags (`v4.2.0`), never deploy `latest`, keep the previous digest around for rollback.',
        ],
        figure: {
          animation: 'docker-tag-vs-digest',
          imageAlt:
            'Re-pushing moves tag v2 to new bytes while the digest stays pinned to the original image.',
          caption:
            'Re-push moves the tag. The digest still names the original bytes.',
        },
      },
      {
        id: 'rollback',
        title: 'Rollback is run the previous image',
        body: [
          'When a bad release is live, you do not “undo” a container in place. You point the service at the **previous known-good image** (by tag you still trust, or better by digest) and replace the containers. Traffic recovers when the old bits are running again.',
        ],
        figure: {
          animation: 'docker-rollback',
          imageAlt:
            'Bad v3 running, then repoint to v2 digest, containers replaced, traffic recovers.',
          caption:
            'Bad release → repoint to a known-good digest → replace containers.',
        },
        callout: {
          kind: 'tip',
          title: 'Keep the previous digest',
          body: [
            'If every deploy overwrites the only tag you have, rollback has nowhere to go. Record the digest you shipped (CI output, release notes) so the previous good image is one pull away.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What comes next',
        body: [
          'Images move safely between machines. Next is living on a **shared host**: restart policies that match the job, memory and CPU limits so one container cannot starve the others, and hardening beyond non-root.',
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
