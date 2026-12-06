const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const { compile, tokenize } = require("../template.js");

function makeTempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), "template-js-test-"));
}

test("tokenize parses plain, quoted, and escaped arguments", () => {
    assert.deepEqual(tokenize("images.js img/ 3"), ["images.js", "img/", "3"]);
    assert.deepEqual(tokenize('card.js "hello world" \'two words\''), ["card.js", "hello world", "two words"]);
    assert.deepEqual(tokenize('echo.js "a \\"quoted\\" value" plain\\ space'), ["echo.js", 'a "quoted" value', "plain space"]);
    assert.equal(tokenize('broken.js "unterminated'), null);
});

test("JS templates receive currentPath with no extra params by default", () => {
    const dir = makeTempDir();
    try {
        fs.writeFileSync(
            path.join(dir, "greet.js"),
            "exports.main = function(currentPath, ...rest) { return JSON.stringify({ currentPath, rest }); };\n"
        );
        const input = path.join(dir, "index.template.html");
        fs.writeFileSync(input, "<div>[greet.js]</div>");

        const result = compile(input);
        const parsed = JSON.parse(result.slice("<div>".length, -"</div>".length));
        assert.equal(parsed.currentPath, path.resolve(dir) + "/");
        assert.deepEqual(parsed.rest, []);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("JS templates consume optional positional and quoted parameters", () => {
    const dir = makeTempDir();
    try {
        fs.writeFileSync(
            path.join(dir, "card.js"),
            'exports.main = function(currentPath, title = "Default", subtitle = "") { return `<h2>${title}</h2><p>${subtitle}</p>`; };\n'
        );
        const input = path.join(dir, "page.template.html");
        fs.writeFileSync(
            input,
            [
                "[card.js]",
                "[card.js Photos]",
                '[card.js "Summer Trip" \'July 2026\']',
            ].join("\n")
        );

        const result = compile(input);
        assert.equal(
            result,
            [
                "<h2>Default</h2><p></p>",
                "<h2>Photos</h2><p></p>",
                "<h2>Summer Trip</h2><p>July 2026</p>",
            ].join("\n")
        );
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("recursive HTML templates, escapes, non-file brackets, and spaced paths work", () => {
    const dir = makeTempDir();
    try {
        const sub = path.join(dir, "sub dir");
        fs.mkdirSync(sub);
        fs.writeFileSync(path.join(sub, "echo.js"), "exports.main = function(p, msg) { return `[${msg}]`; };\n");
        fs.writeFileSync(path.join(dir, "inner.html"), '<span>["sub dir/echo.js" ok]</span>');
        fs.writeFileSync(path.join(dir, "my header.html"), "<header>Top</header>");

        const input = path.join(dir, "index.template.html");
        fs.writeFileSync(
            input,
            "[my header.html]\n[not-a-file]\n[[inner.html]]\n\\[inner.html]"
        );

        const result = compile(input);
        assert.equal(
            result,
            "<header>Top</header>\n[not-a-file]\n[<span>[ok]</span>]\n[inner.html]"
        );
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("CLI compiles input with parameterized JS template to output file", () => {
    const dir = makeTempDir();
    try {
        fs.writeFileSync(
            path.join(dir, "repeat.js"),
            "exports.main = function(currentPath, text, count) { return text.repeat(Number(count)); };\n"
        );
        const input = path.join(dir, "in.html");
        const output = path.join(dir, "out.html");
        fs.writeFileSync(input, "Result: [repeat.js ha 3]");

        execFileSync(process.execPath, [path.resolve(__dirname, "../template.js"), input, output]);
        assert.equal(fs.readFileSync(output, "utf8"), "Result: hahaha");
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
