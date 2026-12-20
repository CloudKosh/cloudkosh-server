import Page from "@entity-access/server-pages/dist/Page.js";
import { renderUIClient } from "../../../common/renderUIClient.js";


export default class extends Page {

    run() {
        return renderUIClient(this, "dist/apps/metrics/MetricsApp")
    }
}