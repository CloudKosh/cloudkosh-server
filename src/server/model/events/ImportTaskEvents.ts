import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import ImportTask from "../entities/ImportTask.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";
import ChangeEntry from "@entity-access/entity-access/dist/model/changes/ChangeEntry.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import WorkflowContext from "@entity-access/entity-access/dist/workflows/WorkflowContext.js";
import ImportActionWorkflow from "../../workflows/import-actions/ImportActionWorkflow.js";
import EncryptionService from "../../services/encryption/EncryptionService.js";

export default class ImportTaskEvents extends AuthenticatedEvents<ImportTask> {

    @Inject wc: WorkflowContext;

    @Inject
    private es: EncryptionService;

    filter(query: IEntityQuery<ImportTask>) {

        if(!this.verify) {
            return query;
        }
        this.sessionUser.ensureLoggedIn();
        if(this.sessionUser.isAdmin) {
            return query;
        }
        return query
            .where(this.sessionUser,
                (x, p) =>
                    x.destNamespace.namespaceUsers
                        .some((u) =>
                            u.userID === p.userID)
                    || x.destBucket.namespace.namespaceUsers
                        .some((u) =>
                            u.userID === p.userID)
            );

    }

    beforeInsert(entity: ImportTask, entry: ChangeEntry<ImportTask>) {
        entity.folder = entity.folder?.trim();

        if(entity.connectionString) {
            entity.encryptedConnectionString = this.es.general.encrypt(entity.connectionString);
        }

        if(entity.secretAccessKey) {
            entity.encryptedSecretAccessKey = this.es.general.encrypt(entity.secretAccessKey);
        }

        if(entity.password) {
            entity.encryptedPassword = this.es.general.encrypt(entity.password);
        }

        if(entity.privateKey) {
            entity.encryptedPrivateKey = this.es.general.encrypt(entity.privateKey);
        }
    }

    async beforeUpdate(entity: ImportTask, entry: ChangeEntry<ImportTask>) {
        if(entity.connectionString) {
            entity.encryptedConnectionString = this.es.general.encrypt(entity.connectionString);
        }

        if(entity.secretAccessKey) {
            entity.encryptedSecretAccessKey = this.es.general.encrypt(entity.secretAccessKey);
        }

        if(entity.password) {
            entity.encryptedPassword = this.es.general.encrypt(entity.password);
        }

        if(entity.privateKey) {
            entity.encryptedPrivateKey = this.es.general.encrypt(entity.privateKey);
        }

        if(entity.status === "restart") {
            entity.nextToken = null;
            await ImportActionWorkflow.queue(this.wc, entity.taskID);
        }
    }

    async afterInsert(entity: ImportTask, entry: ChangeEntry<ImportTask>) {
        await ImportActionWorkflow.queue(this.wc, entity.taskID);
    }

}