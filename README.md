# Zyven JAR Builder

A mobile-friendly website that turns Java source files and Gradle/Maven ZIP projects into downloadable JAR files.

## Features
- Upload one `.java` file or a `.zip` project (40 MB maximum).
- Individual Java files are compiled with `javac` and packaged with `jar`.
- ZIP projects are built using their Gradle wrapper, installed Gradle, or Maven.
- Live build logs and a downloadable JAR.
- Temporary build files are deleted after 30 minutes.
- ZIP path traversal checks, upload limits, and API rate limiting.

## Run locally
Requirements: Node.js 20+ and JDK 21+ (`java`, `javac`, and `jar` on PATH). For ZIP builds, also install Gradle or Maven, or include the project's Gradle wrapper.

```bash
npm install
npm start
```
Open http://localhost:3000

## Deploy
The included `Dockerfile` installs Node.js 22 and JDK 21. Deploy this repository to a Docker-capable host such as Render:
1. Push the contents of this folder to a GitHub repository.
2. In Render, create a new **Web Service** from that repository.
3. Select **Docker** as the runtime and deploy.
4. Open the service URL.

Do not deploy this as a static-only site: compilation requires the Node backend and a JDK. The included `render.yaml` is an optional Blueprint configuration.

## Supported project layouts
- Gradle: `gradlew` + `build.gradle` / `build.gradle.kts`
- Gradle installed on server: `build.gradle` / `build.gradle.kts`
- Maven: `pom.xml`

The project should produce its JAR under Gradle's `build/libs` or Maven's `target` directory. The largest non-sources/non-javadoc JAR is selected.

## Important limitations
- The `.java` upload option compiles a single source file. If it imports third-party libraries or depends on other source files, upload the complete project as ZIP instead.
- Multi-module projects and custom artifact output paths may need adjustments.
- Run builds only from source you trust. This service executes project build scripts, so do not expose an unrestricted public instance to untrusted uploads. For production, add authentication, stronger sandboxing/container isolation, and storage quotas.
- Jobs and files are held in server memory/temp storage and are not durable across restarts.
