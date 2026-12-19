import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../model/KoshDbContext.js";

@RegisterScoped
export default class LoggerService {

    @Inject db?: KoshDbContext;

    async saveMetrics(serverID, hostName, serverGroup, body) {
        
    }

    async saveLog(serverID, hostName, serverGroup, body) {
        
    }

}