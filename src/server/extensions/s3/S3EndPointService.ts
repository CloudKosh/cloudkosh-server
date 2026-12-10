import Inject, { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { cacheFor, ICacheContainer, ObjectCache } from "../../../common/cacheFor.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import EncryptionService from "../../services/encryption/EncryptionService.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import { verifyS3Signature } from "./S3Utils.js";

@RegisterSingleton
export default class S3EndPointService
    implements ICacheContainer<S3EndPointService>
{

    declare cache: ObjectCache<S3EndPointService>;

    @Inject es: EncryptionService;

    @cacheFor()
    public async getSecretKey(accessKeyId) {
        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);
        const ats = await db.accessTokens.where({ accessKeyId }, (x, p) => x.tokenID === p.accessKeyId)
            .updateSelect((x) => ({ lastUsed: Sql.date.now()}));
        if(!ats.length) {
            throw new EntityAccessError(`No access key found or disabled`);
        }
        return this.es.general.decrypt(ats[0].encryptedSecret);
    }

    async verifyPage(page: Page, basePath: string) {

        const req = page.request;

        const auth = await verifyS3Signature({
            method: req.method || 'GET',
            url: req.url || '/',
            headers: req.headers,
            bodyStream: verifyStream,
            basePath,
            getSecretAccessKey: (accessKeyId) => this.getSecretKey(accessKeyId),
        });

        if (!auth.valid) {
            return sendXmlError(res, 403, auth.errorCode, 'Signature verification failed');
        }

    }

}