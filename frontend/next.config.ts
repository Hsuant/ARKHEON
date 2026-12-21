import type { NextConfig } from "next";

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  async redirects() {
    return [{source:"/about",has:[{type:"query",key:"edit",value:"1"}],destination:"/admin?tab=profile",permanent:false}];
  },
  async rewrites() {
    return {
      beforeFiles:[{
        source:"/:view(archive|topics)",has:[{type:"query",key:"page"}],
        missing:["date","category","tag"].map(key=>({type:"query" as const,key})),
        destination:"/results/:view",
      }],
      afterFiles:[{source:"/articles/:id",has:[{type:"query",key:"from",value:"search"}],destination:"/results/articles/:id"}],
      fallback:[],
    };
  },
  devIndicators: false,
  poweredByHeader: false,
  compress: false,
  // Keep dynamic page metadata in the initial head for every reader.
  htmlLimitedBots: /.*/,
  webpack(config,{dev,isServer}) {
    config.module.rules.push({
      test:/[\\/]src[\\/](app[\\/]\(site\)|shared|features[\\/](home|catalog|articles|about|appearance|search))[\\/].*\.tsx$/,
      enforce:"pre",loader:require.resolve("./build/markup.cjs"),
    });
    if (!dev && !isServer) config.plugins.push(require("./build/assets.cjs"));
    return config;
  },
  experimental: { cpus: 2 },
};
export default config;
