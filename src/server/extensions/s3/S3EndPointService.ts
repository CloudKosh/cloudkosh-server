import Inject, { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { cacheFor, ICacheContainer, ObjectCache } from "../../../common/cacheFor.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import EncryptionService from "../../services/encryption/EncryptionService.js";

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

        const at = ats[0];
        const secretAccessKey = this.es.general.decrypt(at.encryptedSecret);
        return { secretAccessKey, userID: at.userID};
    }

}