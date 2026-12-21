const ts = require("typescript");
const postcss = require("postcss");

// Wrap statements and long argument lists without splitting literals or regexes.
function javascript(source) {
  const file = ts.createSourceFile("chunk.js",source,ts.ScriptTarget.Latest);
  let output = "", start = 0;
  function visit(node) {
    ts.forEachChild(node,visit);
    let end = node.end;
    if (source[end]==="," && end-start>260) end++;
    else if (!ts.isStatement(node) || end-start<85 || !/[;}]/.test(source[end-1])) return;
    output+=source.slice(start,end)+"\n";
    start=end;
  }
  visit(file);
  return output+source.slice(start);
}

function css(source) {
  const root = postcss.parse(source);
  root.walk(node=>{
    let indent = "";
    for (let parent=node.parent;parent!==root;parent=parent.parent) indent+="  ";
    node.raws.before="\n"+indent;
    if (node.nodes) {
      node.raws.between=" ";
      node.raws.after="\n"+indent;
    } else if (node.type==="decl") node.raws.between=": ";
  });
  return root.toString().trim()+"\n";
}

module.exports = {
  apply(compiler) {
    const {Compilation,sources} = compiler.webpack;
    compiler.hooks.thisCompilation.tap("ReadableAssets",compilation=>{
      compilation.hooks.processAssets.tap({
        name:"ReadableAssets",stage:Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE+1,
      },assets=>{
        for (const [name,asset] of Object.entries(assets)) {
          if (!/^static\/(chunks|css)\/.*\.(js|css)$/.test(name)) continue;
          const format = name.endsWith(".css") ? css : javascript;
          compilation.updateAsset(name,new sources.RawSource(format(asset.source().toString())));
        }
      });
    });
  },
};
