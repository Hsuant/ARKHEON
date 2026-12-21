const ts = require("typescript");

// Keep whitespace in the React tree on both sides of hydration. Only block
// containers opt in. Inline prose, SVG, code and form values stay untouched.
const blocks = new Set(["body","main","header","nav","section","article","aside","footer","div","ul","fieldset","form"]);

module.exports = function markup(source) {
  const file = ts.createSourceFile(this.resourcePath,source,ts.ScriptTarget.Latest);
  let result = "", offset = 0;
  function visit(node) {
    if (ts.isJsxElement(node) && blocks.has(node.openingElement.tagName.getText(file))) {
      for (const child of node.children) {
        const text = ts.isJsxText(child) && child.getFullText(file);
        if (text && /^\s*\n *$/.test(text)) {
          result+=source.slice(offset,child.pos)+"{"+JSON.stringify(text.replaceAll("\r",""))+"}";
          offset=child.end;
        } else visit(child);
      }
    } else ts.forEachChild(node,visit);
  }
  visit(file);
  return result+source.slice(offset);
};
