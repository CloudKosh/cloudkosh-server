import { ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { globalServices } from "../../globalServices.js";
import KoshDbContext from "../../server/model/KoshDbContext.js";
import AppServer from "../../AppServer.js";
import EncryptionService from "../../server/services/encryption/EncryptionService.js";
import CloudKoshClient from "@cloudkosh/client/dist/CloudKoshClient.js";


async function init() {
    const ws = new AppServer();
    await ws.init(true);
    await ws.start();

    // seed test access key
    using scope = ServiceProvider.createScope(globalServices);
    const db = scope.resolve(KoshDbContext);
    const es = scope.resolve(EncryptionService);
    db.verifyFilters = false;

    const user = await db.users.asQuery().first();

    const secretAccessKey = `12345`;
    
    const at = await db.accessTokens.statements.insert({
        userID: user.userID,
        encryptedSecret: es.general.encrypt(secretAccessKey)
    });

    const accessKey = at.tokenID;

    const ns = db.namespaces.add({
        name: "ns1"
    });

    await db.saveChanges();

    // add storages...
    db.namespaceStorages.statements.insert({
        type: "disk",
        bucket: "/tmp/s1",
        name: "disk",
        namespaceID: ns.id,        
    });

    await db.saveChanges();

    // enabled only in testing...
    await db.namespaces.withKeys({ id: ns.id}).update({ isReady: true });

    const bucket = await db.buckets.statements.insert({
        namespaceID: ns.id,
        name: `b${Date.now()}`
    });

    return {
        namespace: ns,
        user,
        accessKey,
        secretAccessKey,
        bucket
    };
}

const initPromise = init();

export default class TestContext implements Disposable {
    static async create() {
        const scope = globalServices.createScope();
        return new TestContext(scope, await initPromise);
    }

    constructor(
        public readonly scope: ServiceProvider,
        public readonly config: Awaited<ReturnType<typeof init>>,
        public readonly db = scope.resolve(KoshDbContext),
    ) {

    }

    [Symbol.dispose]() {
        return this.scope[Symbol.dispose]();
    }

    createClient() {
        return CloudKoshClient.connect({
            host: "localhost:8080",
            namespace: this.config.namespace.name,
            bucket: this.config.bucket.name,
            accessKey: this.config.accessKey,
            secretAccessKey: this.config.secretAccessKey,
            secure: false
        })
    }

}