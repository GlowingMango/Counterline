import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const shell = readFileSync("src/interface.html", "utf8");
const js = ["music", "logic", "audio"].map(n => readFileSync("src/" + n + ".js", "utf8"));
mkdirSync("dist", {recursive: true});
writeFileSync("dist/Counterline.html", shell.replace("/*MODULES*/", () => js.join("\n")));
