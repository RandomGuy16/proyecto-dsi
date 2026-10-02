plugins {
	java
	id("org.springframework.boot") version "4.1.1"
	id("io.spring.dependency-management") version "1.1.7"
}

group = "colombina.api"
version = "0.0.1-SNAPSHOT"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(25)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter")
	testImplementation("org.springframework.boot:spring-boot-starter-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")

  // web controllers and stuff
  implementation("org.springframework.boot:spring-boot-starter-web")
  implementation("jakarta.validation:jakarta.validation-api")

  // persistence
  implementation("org.springframework.boot:spring-boot-starter-data-jpa")
  // use sqlserver (para que instalar otra wbda)
  runtimeOnly("com.microsoft.sqlserver:mssql-jdbc")
}

tasks.withType<Test> {
	useJUnitPlatform()
}
