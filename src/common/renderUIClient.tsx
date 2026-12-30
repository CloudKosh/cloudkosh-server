import Content from "@entity-access/server-pages/dist/Content.js";
import HtmlDocument from "@entity-access/server-pages/dist/html/HtmlDocument.js";
import WebAtomsLogo from "@entity-access/server-pages/dist/html/WebAtomsLogo.js";
import XNode from "@entity-access/server-pages/dist/html/XNode.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import { globalEnv } from "../globalEnv.js";

export const renderUIClient = async (page: Page, view?: string, { addScript } : { addScript?: string } = {}) => {


    const uiPackage = globalEnv.ui;

    const uiVersion = page.query?.["ui-version"] ?? uiPackage.version;

    const packageRoot = `https://${uiPackage.cdn}/npm/${uiPackage.package}@${uiVersion}`;

    const { serverPackage , serverPackageVersion } = globalEnv;

    const moduleInfo = JSON.stringify({
        ui: {
            package: uiPackage.package,
            version: uiVersion
        },
        server: {
            package: serverPackage,
            version: serverPackageVersion
        }
    });

    const maxStreamSize = 500 * 1024 * 1024;

    view ??= uiPackage.view;

    return Content.html(<HtmlDocument>
        <head>
            <meta charset="utf-8"/>
            <meta name="viewport" content="width=device-width, shrink-to-fit=YES, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
            <title>Cloud Kosh</title>
            <script>
                var moduleInfo = {moduleInfo};
                var cloudKosh = {JSON.stringify({
                    maxStreamSize
                })};
                {addScript};
            </script>
            <link rel="manifest1" href="/pwa/manifest.json"/>
            <style>
                {`html, body {
                    height: 100vh;
                    width: 100vw;
                    margin: 0;
                }`}
            </style>
        </head>
        <body>
            <WebAtomsLogo/>
            <div id="webAtomsLoader" style="height: 100%;width: 100%; display: flex; align-items: center; justify-content: center;">
                <div style="padding: 10px; border-radius: 10px; background-color: dodgerblue; color: white;">
                    Loading...
                </div>
            </div>

            <script
                src={`${packageRoot}/${view}.loader.js`}
                ></script>
        </body>
    </HtmlDocument>);
};

