FROM gradle:8.11.1-jdk21-alpine

# Install Node.js + Git + Bash so users need ZERO local JDK/Gradle/Node setup
RUN apk add --no-cache nodejs npm git bash

WORKDIR /workspace

COPY build.gradle settings.gradle ./
RUN gradle dependencies --no-daemon || true

COPY . .

CMD ["npm", "run", "demo"]
