# OpenAPI Generator for Angular 22

[![Build](https://github.com/ls1intum/openapi-generator-angular22/actions/workflows/build.yml/badge.svg)](https://github.com/ls1intum/openapi-generator-angular22/actions)
[![Maven Central](https://img.shields.io/maven-central/v/de.tum.cit.aet/openapi-generator-angular22)](https://search.maven.org/artifact/de.tum.cit.aet/openapi-generator-angular22)

A custom [OpenAPI Generator](https://openapi-generator.tech/) for generating modern **Angular 22** TypeScript client code with best practices.

## Features

- **Signal-based `httpResource`** for GET requests (reactive, auto-refetching)
- **Services** declared with `@Service()` that use the `inject()` function for mutations (POST, PUT, DELETE)
- **Standalone services** (provided in the root injector, no NgModules required)
- **Strict TypeScript** with `readonly` modifiers on response models
- **Clean file organization** (separate files for services vs resources)
- **Compatible** with openapi-generator ecosystem (CLI, Maven, Gradle)

## Generated Code Example

### Models
```typescript
export interface Course {
    readonly id: number;
    readonly title: string;
    readonly shortName: string;
    readonly description?: string;
    readonly startDate?: string;
    readonly endDate?: string;
    readonly semester?: string;
    readonly testCourse?: boolean;
    readonly onlineCourse?: boolean;
    readonly maxComplaints?: number;
    readonly maxTeamComplaints?: number;
    readonly maxComplaintTimeDays?: number;
    readonly studentGroupName?: string;
    readonly teachingAssistantGroupName?: string;
    readonly editorGroupName?: string;
    readonly instructorGroupName?: string;
    readonly color?: string;
    readonly courseIcon?: string;
}

export interface CourseCreate {
    title: string;
    shortName: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    semester?: string;
    testCourse?: boolean;
    onlineCourse?: boolean;
    color?: string;
}

export interface CourseUpdate {
    title?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    semester?: string;
    color?: string;
}
```

### Unions (`oneOf`, `anyOf`)

A `oneOf` or `anyOf` schema with at least two branches besides a `{type: 'null'}` one becomes a union of its branches,
with a `null` member when the schema is nullable or has such a branch:

```typescript
export type QuizQuestionCreate = MultipleChoiceQuestionCreate | ShortAnswerQuestionCreate;
```

A primitive or array branch keeps its type (`string`, `Array<A>`), and an inline enum branch contributes its values
(`'easy' | 'hard'`). A single-model-plus-null `oneOf` or `anyOf` can produce a model that copies `A` without a
`null` member, while JSON response types preserve `A | null`.

A TypeScript union is not exclusive: a value may match several branches. `anyOf` allows that as well, so for `anyOf`
the union is the exact type; use it when branches overlap, such as two projections of one object where one adds
fields. `oneOf` forbids it, so for `oneOf` the union is exact only when every branch has a distinct single-value
discriminator or a primitive type of its own in TypeScript. `integer` and `number` both become `number`, so their
union accepts `1`, which matches both branches. With a distinct single-value enum per branch
(`type: {type: string, enum: [multiple-choice]}`, which springdoc emits for `@Schema(allowableValues = ...)`), a
`switch` on the discriminator also narrows the union. Branches that declare it as a plain `string` give a union that
neither narrows nor rejects a value matching two branches. A schema with both `oneOf` and `anyOf` becomes the union of
its `oneOf` branches.

Properties declared on the `oneOf` or `anyOf` schema itself apply to every object branch. When an object branch does
not declare one, or does not require one the schema requires, the object branches are intersected with those
properties; other branches carry no properties and stay outside:

```typescript
export type RefinementResponse = (RefinementSuccess | RefinementFailure) & {
    readonly type: string;
} | number;
```

When every object branch already declares the schema's properties, the union stays plain. A subtype that extends a
union schema with `allOf`, the shape springdoc emits for a sealed hierarchy, declares the schema's properties
itself, since an interface cannot extend a union.

### API Service (Mutations)

The example omits how generated methods filter request options; they forward only `context` and `headers`.

```typescript
@Service()
export class CourseApi {
    private readonly http = inject(HttpClient);
    private readonly basePath = '/api';

    createCourse(courseCreate: CourseCreate, options?: RequestOptions): Observable<Course> {
        const url = `${this.basePath}/courses`;
        return this.http.post<Course>(url, courseCreate, options);
    }

    deleteCourse(courseId: number, options?: RequestOptions): Observable<void> {
        const url = `${this.basePath}/courses/${courseId}`;
        return this.http.delete<void>(url, options);
    }

    updateCourse(courseId: number, courseUpdate: CourseUpdate, options?: RequestOptions): Observable<Course> {
        const url = `${this.basePath}/courses/${courseId}`;
        return this.http.put<Course>(url, courseUpdate, options);
    }
}
```

### Resources (GET with httpResource)
```typescript
import { appendQueryParam } from './query-params';

const BASE_PATH = '/api';

export interface GetAllCoursesParams {
    onlyActive?: boolean;
    page?: number;
    size?: number;
}

export function getAllCoursesResource(params?: Signal<GetAllCoursesParams>): HttpResourceRef<Array<Course> | undefined> {
    return httpResource<Array<Course>>(() => {
        const queryParams = params?.() ?? {};
        const searchParams = new URLSearchParams();
        appendQueryParam(searchParams, 'onlyActive', queryParams.onlyActive);
        appendQueryParam(searchParams, 'page', queryParams.page);
        appendQueryParam(searchParams, 'size', queryParams.size);
        const queryString = searchParams.toString();
        const query = queryString ? '?' + queryString : '';
        return `${BASE_PATH}/courses${query}`;
    });
}

export function getCourseResource(courseId: Signal<number | undefined> | number): HttpResourceRef<Course | undefined> {
    return httpResource<Course>(() => {
        const courseIdValue = typeof courseId === 'function' ? courseId() : courseId;
        if (courseIdValue === undefined) {
            return undefined;
        }
        return `${BASE_PATH}/courses/${courseIdValue}`;
    });
}
```

### Query Parameters

`api/query-params.ts` holds `appendQueryParam`, which service and resource files with query parameters and service files
with URL-encoded forms import. It sends each parameter in its declared `style` and `explode`:

- `form` with explode, the default, repeats the key of an array or set and sends an object as one key per property.
  A nested object gets dotted keys (`range.min=1`), which is how Spring binds a query DTO, since OpenAPI defines no
  format for it.
- Without explode, `form`, `spaceDelimited` and `pipeDelimited` join an array, or an object's keys and values, with a
  comma, a space or a pipe.
- `deepObject` sends `filter[name]=x`. A nested object goes out as `filter[range][min]=1` and an array property as
  repeated `filter[ids]` keys, conventions OpenAPI leaves open.
- A parameter declared with JSON content, `application/json` or a `+json` type, goes out as JSON. Content of
  another media type, such as `text/plain`, goes out in the default style.

Outside JSON content, the helper leaves out `null` and `undefined` values and items, and empty arrays, sets and
objects. Dates go out as ISO 8601. OpenAPI defines no query format for an object or array inside an array, or for a
parameter that is an array under `deepObject`, so the helper throws, naming the property, when it gets one. A style
that OpenAPI does not allow in a query, such as `simple`, fails generation.

### Multipart Bodies

`api/multipart.ts` holds one function per kind of field, such as `appendFile` and `appendJsonArray`, which service
files with multipart bodies import. Each method appends a field with one call, such as
`appendFile(formData, 'file', file);`. The function's parameter type states what the field may hold, and the function
leaves out a null or undefined field, so the method holds no guarded `formData.append` blocks.

Each multipart field follows its `encoding`. A field, or each item of an array or set except null ones, becomes one
part. A binary field (`format: binary`) is typed `File`, or `Array<File>`, and goes out as it is, so the part carries
the file's name; `FormData` would send a plain `Blob` with the name `blob`. To send a `Blob`, for example from
`canvas.toBlob()` or `response.blob()`, wrap it in a named file: `new File([blob], 'name.png')`. Up to 2.0.0 these
fields were typed `Blob`; callers that pass a plain `Blob` need that wrap now, which is a breaking change. A string,
number, boolean or enum value goes out as text, which is OpenAPI's default, and a `Date` as ISO 8601, or as a full
date for `format: date`. An untyped value, such as an item of `items: {}`, goes out by what it holds at runtime, so
files stay files. Objects and maps go out as one JSON part, and
so does any field whose `encoding` names `application/json` or a `+json` media type. Spring reads a `@RequestPart List<String>` from one JSON part, so declare
that encoding for it:

```yaml
encoding:
  tags:
    contentType: application/json
```

### The HTTP Method QUERY

OpenAPI 3.1 has no field for the HTTP method `QUERY`. Describe such an operation as `post` with the extension
`x-http-method: QUERY`, and the method calls `http.request('QUERY', url, { body, ... })` instead of `http.post(...)`.

### URL-Encoded Form Bodies

A request body of `application/x-www-form-urlencoded` goes out as a URL-encoded string with that media type, not as
`FormData`, which Angular would send as `multipart/form-data`. Each field follows the query rules above through the
same helper: the style and `explode` of its `encoding` entry, or form with `explode` by default. Null and undefined
fields are left out, and an empty string is sent. Date-only fields mapped to `Date` use `YYYY-MM-DD`, including array
items. The parser fills in the form style for an `encoding` entry without one, so a `contentType` in an entry has no effect. Declared header parameters are sent next to the form's
`Content-Type`.

## Installation

### Gradle (Artemis, other AET projects)

Add to your `build.gradle.kts`:

```kotlin
plugins {
    id("org.openapi.generator") version "7.21.0"
}

dependencies {
    // Add as a dependency to the openapi generator
    openapiGenerator("de.tum.cit.aet:openapi-generator-angular22:4.3.0")
}

openApiGenerate {
    generatorName.set("angular22")
    inputSpec.set("$projectDir/src/main/resources/openapi.yaml")
    outputDir.set("$buildDir/generated/openapi")
    
    configOptions.set(mapOf(
        "useHttpResource" to "true",
        "useInjectFunction" to "true",
        "separateResources" to "true",
        "readonlyModels" to "true"
    ))
}
```

Add to your `build.gradle` (Groovy DSL):

```groovy
plugins {
    id 'org.openapi.generator' version '7.21.0'
}

dependencies {
    // Add as a dependency to the openapi generator
    openapiGenerator 'de.tum.cit.aet:openapi-generator-angular22:4.3.0'
}

openApiGenerate {
    generatorName = 'angular22'
    inputSpec = "$projectDir/src/main/resources/openapi.yaml"
    outputDir = "$buildDir/generated/openapi"
    configOptions = [
        useHttpResource : 'true',
        useInjectFunction: 'true',
        separateResources: 'true',
        readonlyModels   : 'true'
    ]
}
```

### Maven

```xml
<plugin>
    <groupId>org.openapitools</groupId>
    <artifactId>openapi-generator-maven-plugin</artifactId>
    <version>7.21.0</version>
    <executions>
        <execution>
            <goals>
                <goal>generate</goal>
            </goals>
            <configuration>
                <generatorName>angular22</generatorName>
                <inputSpec>${project.basedir}/src/main/resources/openapi.yaml</inputSpec>
                <output>${project.build.directory}/generated-sources/openapi</output>
                <configOptions>
                    <useHttpResource>true</useHttpResource>
                    <useInjectFunction>true</useInjectFunction>
                    <separateResources>true</separateResources>
                    <readonlyModels>true</readonlyModels>
                </configOptions>
            </configuration>
        </execution>
    </executions>
    <dependencies>
        <dependency>
            <groupId>de.tum.cit.aet</groupId>
            <artifactId>openapi-generator-angular22</artifactId>
            <version>4.3.0</version>
        </dependency>
    </dependencies>
</plugin>
```

### CLI

```bash
# Download the generator and OpenAPI Generator CLI JARs
wget https://github.com/ls1intum/openapi-generator-angular22/releases/download/v4.3.0/openapi-generator-angular22-4.3.0.jar
wget https://repo.maven.apache.org/maven2/org/openapitools/openapi-generator-cli/7.21.0/openapi-generator-cli-7.21.0.jar

# Generate code
java -cp openapi-generator-angular22-4.3.0.jar:openapi-generator-cli-7.21.0.jar \
    org.openapitools.codegen.OpenAPIGenerator generate \
    -g angular22 \
    -i openapi.yaml \
    -o ./generated
```

## Configuration Options

| Option                   | Default | Description                                                                       |
|--------------------------|---------|-----------------------------------------------------------------------------------|
| `useHttpResource`        | `true`  | Use `httpResource` for GET requests instead of `HttpClient`                       |
| `useInjectFunction`      | `true`  | Use `inject()` function instead of constructor injection                          |
| `separateResources`      | `true`  | Generate separate `*-resources.ts` files for GET operations                       |
| `readonlyModels`         | `true`  | Add `readonly` modifier to response model properties                              |
| `observeResponseHeaders` | `false` | Return `HttpResponse<T>` from service methods whose 2xx responses declare headers |

A service method returns `Observable<T>` with the response body. It returns `Observable<HttpResponse<T>>`, with the
body in `body` and the response headers in `headers`, in two cases:

- The operation downloads a file: a 2xx response has a `format: binary` schema, whatever its media type. This does not
  depend on an option.
- `observeResponseHeaders` is on and a 2xx response of the operation declares `headers`, such as a pagination flag or
  the `Location` of a `201`. A header declared only on an error response does not count, since
  `HttpErrorResponse` already exposes it. The option is off by default, because it changes the return type of every
  such method.

Header observation does not change resource factories; `HttpResourceRef` exposes response headers as `headers()`.

JSON methods return `Observable<T | null>` when the OpenAPI document declares both body-bearing and bodyless
successes (for example, `200 Job` and `204`), or a nullable success body, including a single nullable `200`.
OpenAPI 3.0 and 3.1 nullability are supported. Nullable properties, items and error responses do not make the
successful response itself nullable; pure bodyless operations keep `Observable<void>`.
An unconstrained JSON schema (`{}`) or omitted schema permits null; enum and composition constraints can exclude it.

```typescript
getActiveJob(): Observable<Job | null>;
getActiveJobResource(): HttpResourceRef<Job | null | undefined>;
```

Separate and inline resources retain `undefined` for loading/idle state. Full-response methods use the same body
type in `HttpResponse<T>`, whose `body` already permits null; nullability does not enable full-response observation.
Different successful DTO schemas are still not combined into a union.
A selected JSON success without a schema uses `unknown`, which already includes null and requires consumers to
validate the value before use. A selected bodyless success takes the type of the lowest success with a schema, or
`unknown` when the other successes have no schema.

The generated call parses JSON and Angular's default `Accept` header prefers it, so a response that lists several
media types is typed from its JSON entry, whatever the declaration order, and `*/*` and `application/*` count as
JSON unless their schema is binary. Any bodyless success makes such a call nullable, whichever media type its body
declares, because an empty response reaches it as `null`. A first entry typed as `Blob` keeps the `Blob` overload,
whether its binary schema is inline, behind a `$ref` or nullable, and a response with only `text/*` types keeps the
text overload; both are typed without `null`. The `default` response counts as a success only when the operation has
no 2xx response.

The input must accurately document absence or nullability; the generator cannot infer it from server code.
Corrected nullable types can break strict consumers: check for null and, for resource values, undefined before dereferencing.

Every service method takes an optional last argument, `options?: RequestOptions`, with a `context` and extra `headers`
for that one request:

```typescript
const skipAlert = new HttpContext().set(SKIP_HTTP_ERROR_ALERT, true);
this.textUnitApi.updateTextUnit(lectureId, textUnit, { context: skipAlert });
```

`context` reaches the interceptors unchanged. A header parameter the operation declares overrides a caller header of the
same name, ignoring case. Only `context` and `headers` are forwarded; the operation's `responseType` and `observe` stay
as generated. An httpResource function takes no options; it builds its request from its arguments alone.

An array with `uniqueItems: true` is typed `Array<T>`, not `Set<T>`. JSON has no sets: a response arrives as an
array, and `JSON.stringify`, which Angular uses for request bodies, sends a `Set` as `{}`. A `typeMappings` entry
`set: 'Set'` restores the old type.

## Usage in Components

```typescript
import { Component, computed, signal, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { 
    CourseApi,
    getCourseResource, 
    getAllCoursesResource,
    Course, 
    CourseCreate,
    CourseUpdate 
} from './generated';

@Component({
    selector: 'app-course-list',
    standalone: true,
    template: `
        @if (courses.isLoading()) {
            <div class="spinner">Loading...</div>
        }

        @if (courses.hasValue()) {
            @for (course of courses.value() ?? []; track course.id) {
                <div (click)="selectCourse(course.id)">
                    {{ course.title }}
                </div>
            }
        }

        @if (selectedCourse.hasValue()) {
            <div class="details">
                Selected: {{ selectedCourse.value()?.shortName }}
            </div>
        }
    `
})
export class CourseListComponent {
    private readonly courseApi = inject(CourseApi);

    // Reactive state
    protected readonly page = signal(0);
    protected readonly selectedCourseId = signal<number | undefined>(undefined);

    // Resources - automatically refetch when signals change
    protected readonly courses = getAllCoursesResource(
        computed(() => ({ page: this.page(), size: 20, onlyActive: true }))
    );

    protected readonly selectedCourse = getCourseResource(
        computed(() => this.selectedCourseId() ?? -1)
    );

    selectCourse(id: number): void {
        this.selectedCourseId.set(id);
    }

    async createCourse(data: CourseCreate): Promise<void> {
        const created = await firstValueFrom(this.courseApi.createCourse(data));
        console.log('Created:', created);
        this.courses.reload(); // Refresh the list
    }

    async updateCourse(courseId: number, data: CourseUpdate): Promise<void> {
        const updated = await firstValueFrom(this.courseApi.updateCourse(courseId, data));
        console.log('Updated:', updated);
        this.courses.reload(); // Refresh the list
    }

    async deleteCourse(courseId: number): Promise<void> {
        await firstValueFrom(this.courseApi.deleteCourse(courseId));
        this.courses.reload(); // Refresh the list
    }
}
```

## Building from Source

```bash
git clone https://github.com/ls1intum/openapi-generator-angular22.git
cd openapi-generator-angular22
./gradlew build
```

The tests type-check the generated code with the TypeScript compiler pinned in `src/test/typescript`, so the build
needs Node.js and npm.

## Trying the Example Generator

```bash
./gradlew generateExample
```

This generates Angular client code into `build/generated/example` using `example/example-openapi.yaml`.

## Publishing

The generator is published to **Maven Central**, so consumers resolve it from a plain `mavenCentral()`
repository with no authentication. Releases are automated: pushing a `v*` tag runs the publish job in
[`.github/workflows/build.yml`](.github/workflows/build.yml), which uploads the signed artifacts to the
Central Portal. See **[RELEASING.md](RELEASING.md)** for the one-time account/secret setup and the full
release procedure.

```bash
# Build the artifacts into your local Maven repository (no signing key required) — this is how
# downstream projects (e.g. Artemis) build the generator from source to regenerate their client.
./gradlew publishToMavenLocal
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see [LICENSE](LICENSE) file.

## Related Projects

- [Artemis](https://github.com/ls1intum/Artemis) - Interactive Learning with Automated Feedback
- [OpenAPI Generator](https://openapi-generator.tech/) - The base generator framework
