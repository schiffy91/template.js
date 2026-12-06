let fs = require("fs");
let path = require("path");

function tokenize(text) {
    let tokens = [];
    let current = "";
    let quote = null;
    let hasToken = false;

    for (let i = 0; i < text.length; i++) {
        let ch = text[i];
        if (quote) {
            if (ch === "\\" && quote === "\"" && i + 1 < text.length) {
                current += text[++i];
            } else if (ch === quote) {
                quote = null;
            } else {
                current += ch;
            }
            hasToken = true;
        } else if (ch === "\"" || ch === "'") {
            quote = ch;
            hasToken = true;
        } else if (ch === "\\" && i + 1 < text.length) {
            current += text[++i];
            hasToken = true;
        } else if (/\s/.test(ch)) {
            if (hasToken) {
                tokens.push(current);
                current = "";
                hasToken = false;
            }
        } else {
            current += ch;
            hasToken = true;
        }
    }

    if (quote) {
        return null;
    }
    if (hasToken) {
        tokens.push(current);
    }
    return tokens;
}

function isFile(filePath) {
    try {
        return fs.statSync(filePath).isFile();
    } catch (error) {
        return false;
    }
}

function resolveDirective(baseDir, raw) {
    let direct = path.join(baseDir, raw);
    if (isFile(direct)) {
        return { template: direct, params: [] };
    }
    let tokens = tokenize(raw);
    if (!tokens || tokens.length === 0) {
        return null;
    }
    let candidate = path.join(baseDir, tokens[0]);
    if (isFile(candidate)) {
        return { template: candidate, params: tokens.slice(1) };
    }
    return null;
}

function compile(inputPath) {
    // Read input
    let input = "";
    try { input = fs.readFileSync(inputPath).toString(); }
    catch (error) { throw "unable to read from file " + inputPath; }

    let baseDir = path.dirname(path.resolve(inputPath));

    // Find templates
    let cursor = 0;
    let start = -1;
    while ((start = input.indexOf("[", cursor)) !== -1) {
        let end = input.indexOf("]", start + 1);
        if (end === -1) {
            break;
        }
        // Check for escapes
        if (start > 0 && input[start - 1] === "\\") {
            input = input.slice(0, start - 1) + input.slice(start);
            cursor = start;
            continue;
        }
        // Check if a file path (with optional parameters)
        let raw = input.substring(start + 1, end);
        let directive = resolveDirective(baseDir, raw);
        if (!directive) {
            cursor = start + 1;
            continue;
        }
        // Recursively compile template
        let { template, params } = directive;
        try {
            let extension = path.extname(template).slice(1).toLowerCase();
            if (extension === "js") {
                let js = require(template);
                let rendered = String(js.main(path.dirname(template) + "/", ...params));
                input = input.substring(0, start) + rendered + input.substring(end + 1);
                cursor = start + rendered.length;
            } else if (extension === "html") {
                let rendered = compile(template);
                input = input.substring(0, start) + rendered + input.substring(end + 1);
                cursor = start + rendered.length;
            } else {
                cursor = end + 1;
            }
        }
        catch (error) {
            console.warn("unable to load or evaluate " + template + ":\n" + error);
            cursor = end + 1;
        }
    }
    return input;
}

if (require.main === module) {
    // Parse arguments
    let args = process.argv.slice(2);
    if (!Array.isArray(args) || args.length != 2) {
        throw "usage: template [input] [output]";
    }
    let inputPath = args[0], outputPath = args[1];
    let output = compile(inputPath);
    try { fs.writeFileSync(outputPath, output); }
    catch (error) { throw "unable to write to file " + outputPath; }
}

module.exports = { compile, tokenize };
