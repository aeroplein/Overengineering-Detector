import { parse } from "@babel/parser";
import { builtinModules } from "node:module";

const PARSEABLE = /\.(c|m)?(j|t)sx?$/i;
const UNSUPPORTED = /\.(vue|svelte|astro)$/i;
const SKIP_KEYS = new Set(["loc", "start", "end", "leadingComments", "trailingComments", "innerComments", "extra"]);

function packageOf(source) {
    if (/^(\.|\/|#|node:)/.test(source) || builtinModules.includes(source.split("/")[0])) return null;
    const parts = source.split("/");
    const size = source.startsWith("@") ? 2 : 1;
    if (parts.length < size) return null;
    return { pkg: parts.slice(0, size).join("/"), subpath: parts.slice(size).join("/") || null };
}

function walk(node, visit, parent = null, key = null) {
    if (Array.isArray(node)) return node.forEach(child => walk(child, visit, parent, key));
    if (!node || typeof node.type !== "string") return;
    visit(node, parent, key);
    for (const [k, value] of Object.entries(node)) {
        if (!SKIP_KEYS.has(k) && value && typeof value === "object") walk(value, visit, node, k);
    }
}

const literal = node => (node?.type === "StringLiteral" ? node.value
    : node?.type === "TemplateLiteral" && node.expressions.length === 0 ? node.quasis[0].value.cooked
    : null);
const isRequire = node => node?.type === "CallExpression" && node.callee.name === "require" && literal(node.arguments[0]) !== null;

// An identifier that names a property, key or import is not a use of the binding.
function isUse(parent, key) {
    if (!parent) return true;
    if (parent.type.startsWith("Import")) return false;
    if ((parent.type === "MemberExpression" || parent.type === "OptionalMemberExpression") && key === "property" && !parent.computed) return false;
    if (parent.type === "ObjectProperty" && key === "key" && !parent.computed && !parent.shorthand) return false;
    if (parent.type === "VariableDeclarator" && key === "id") return false;
    return true;
}

function parseFile({ path, text }) {
    const plugins = [];
    if (/\.(c|m)?tsx?$/i.test(path)) plugins.push("typescript", "decorators-legacy");
    if (/\.(tsx|jsx|js)$/i.test(path)) plugins.push("jsx");
    return parse(text, { sourceType: "unambiguous", plugins, allowReturnOutsideFunction: true });
}

function scanFile(file, ast) {
    const usages = [];
    const bindings = new Map();
    const handled = new Set();

    function add(source, node, kind, name = null, local = null) {
        const target = packageOf(source);
        if (!target) return;
        const usage = { ...target, file: file.path, line: node.loc.start.line, kind, name, refs: [] };
        usages.push(usage);
        if (local) bindings.set(local, usage);
    }

    function bindRequire(pattern, call, member = null) {
        handled.add(call);
        const source = literal(call.arguments[0]);
        if (pattern?.type === "Identifier") {
            add(source, call, member ? "named" : "default", member, pattern.name);
        } else if (pattern?.type === "ObjectPattern" && !member) {
            for (const prop of pattern.properties) {
                if (prop.type === "ObjectProperty" && prop.value.type === "Identifier") add(source, call, "named", prop.key.name ?? prop.key.value, prop.value.name);
                else add(source, call, "namespace");
            }
        } else {
            add(source, call, member ? "named" : "side", member);
        }
    }

    // First pass: collect the imports.
    walk(ast.program, node => {
        if (node.type === "ImportDeclaration") {
            const source = node.source.value;
            if (!node.specifiers.length) add(source, node, "side");
            for (const spec of node.specifiers) {
                if (spec.type === "ImportDefaultSpecifier") add(source, node, "default", null, spec.local.name);
                else if (spec.type === "ImportNamespaceSpecifier") add(source, node, "namespace", null, spec.local.name);
                else {
                    const name = spec.imported.name ?? spec.imported.value;
                    add(source, node, name === "default" ? "default" : "named", name === "default" ? null : name, spec.local.name);
                }
            }
        } else if (node.type === "TSImportEqualsDeclaration" && node.moduleReference.expression) {
            add(node.moduleReference.expression.value, node, "namespace", null, node.id.name);
        } else if ((node.type === "ExportAllDeclaration" || node.type === "ExportNamedDeclaration") && node.source) {
            add(node.source.value, node, "namespace");
        } else if (node.type === "VariableDeclarator" && isRequire(node.init)) {
            bindRequire(node.id, node.init);
        } else if (node.type === "VariableDeclarator" && node.init?.type === "MemberExpression" && isRequire(node.init.object) && !node.init.computed) {
            bindRequire(node.id, node.init.object, node.init.property.name);
        } else if (node.type === "ImportExpression" && literal(node.source) !== null) {
            add(literal(node.source), node, "dynamic");
        } else if (node.type === "CallExpression" && node.callee.type === "Import" && literal(node.arguments[0]) !== null) {
            add(literal(node.arguments[0]), node, "dynamic");
        } else if (isRequire(node) && !handled.has(node)) {
            const before = usages.length;
            add(literal(node.arguments[0]), node, "namespace");
            if (usages.length > before) usages.at(-1).refs.push({ line: node.loc.start.line, call: false, args: [] });
        }
    });

    // Second pass: find where each bound name is used. Shadowing is ignored on purpose:
    // extra refs only make the verdict more cautious.
    walk(ast.program, (node, parent, key) => {
        if (node.type !== "Identifier" && node.type !== "JSXIdentifier") return;
        const usage = bindings.get(node.name);
        if (!usage || !isUse(parent, key)) return;
        if (node.type === "JSXIdentifier" && parent?.type !== "JSXOpeningElement") return;
        const call = parent?.type === "CallExpression" && key === "callee";
        usage.refs.push({ line: node.loc.start.line, call, args: call ? parent.arguments.map(literal) : [] });
    });

    return usages;
}

export function scanImports(files) {
    const usages = [];
    const unparsed = [];
    for (const file of files) {
        if (file.text === null || UNSUPPORTED.test(file.path)) unparsed.push(file);
        else if (PARSEABLE.test(file.path)) {
            try {
                usages.push(...scanFile(file, parseFile(file)));
            } catch {
                unparsed.push(file);
            }
        }
    }
    return { usages, unparsed };
}
