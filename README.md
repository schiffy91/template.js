# template.js

A zero-dependency compile-time HTML templating tool for Node.js that expands recursive HTML includes and parameterized JavaScript modules.

Everything lives in one file (`template.js`) using only Node.js built-in `fs` and `path`. It runs on macOS, Linux, and Windows anywhere Node.js is installed.

## Usage

```sh
node template.js index.template.html index.html
```

## Directive syntax

Place a path relative to the current template inside square brackets:

- `[header.html]` includes another `.html` file and compiles it recursively.
- `[images.js]` loads a CommonJS `.js` module with `require()` and calls `exports.main(currentPath, ...params)`, where `currentPath` is the module's directory with a trailing `/`.
- `[images.js img/ 3]` or `[card.js "Summer Trip" 'July 2026']` passes optional space-separated parameters to `.js` templates, supporting single quotes, double quotes, and backslash escapes.
- `\[header.html]` escapes a literal bracket. Bracket text that does not resolve to an existing file is left untouched.

## Example

`index.template.html`:

```html
[header.html]
<body>
  [images.js img/]
</body>
```

`header.html`:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Gallery</title>
  <link rel="stylesheet" href="css/style.css">
</head>
```

`images.js`:

```js
const fs = require("fs");
const path = require("path");

exports.main = function(currentPath, directory = "img/") {
  return fs
    .readdirSync(path.join(currentPath, directory))
    .map(file => `<img src="${directory}${file}"/>`)
    .join("\n");
};
```

Compiled `index.html`:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Gallery</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <img src="img/image_01.jpg"/>
  <img src="img/image_02.jpg"/>
</body>
```

## Programmatic API and tests

`template.js` also exports `compile(inputPath)` and `tokenize(text)`:

```js
const { compile } = require("./template.js");
const html = compile("index.template.html");
```

Run the built-in `node:test` suite with:

```sh
npm test
```
