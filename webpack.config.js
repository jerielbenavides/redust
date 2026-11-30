const path = require("path");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const packageJson = require("./package.json");

function modify(buffer) {
    const manifest = JSON.parse(buffer.toString());
    manifest.version = packageJson.version;
    return JSON.stringify(manifest, null, 2);
}

module.exports = (env, argv) => ({
    mode: argv.mode || "production",
    // Source maps only for local dev builds; store builds ship without them.
    devtool: argv.mode === "development" ? "inline-source-map" : false,
    entry: {
        redust: path.join(__dirname, "src", "index.ts"),
        popup: path.join(__dirname, "src", "popup.ts"),
        backups: path.join(__dirname, "src", "backups.ts"),
    },
    output: {
        path: path.join(__dirname, "dist"),
        filename: "[name].js",
        clean: true,
    },
    resolve: {
        extensions: [".tsx", ".ts", ".js", ".json"],
    },
    module: {
        rules: [
            {
                test: /\.tsx?$/,
                use: "ts-loader",
                exclude: /node_modules/,
            },
        ],
    },
    plugins: [
        new CopyWebpackPlugin({
            patterns: [
                {
                    from: "./src/manifest.json",
                    to: "manifest.json",
                    transform(content) {
                        return modify(content);
                    },
                },
                {
                    from: "./src/static_resources/",
                    to: "static_resources/",
                },
            ],
        }),
    ],
});
