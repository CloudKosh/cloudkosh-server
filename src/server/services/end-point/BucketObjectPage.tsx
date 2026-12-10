import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import S3EndPointService from "../../extensions/s3/S3EndPointService.js";

export default abstract class BucketPage extends Page {

    @Route
    bucket: string;

    @Inject s3Service: S3EndPointService;

    async run() {

        

        return this.notFound();
    }

}