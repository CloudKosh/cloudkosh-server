import AppDbContext from "@entity-access/server-pages/dist/core/AppDbContext.js";
import User from "./entities/User.js";
import Namespace from "./entities/Namespace.js";
import Bucket from "./entities/Bucket.js";
import BucketFile from "./entities/BucketFile.js";
import BucketFileVersion from "./entities/BucketFileVersion.js";
import FileBlock from "./entities/FileBlock.js";
import FileVersionBlock from "./entities/FileVersionBlock.js";
import AccessToken from "./entities/AccessToken.js";
import NamespaceContent from "./entities/NamespaceContent.js";
import NamespaceStorage from "./entities/NamespaceStorage.js";
import DbLock from "./entities/DbLock.js";
import StorageContent from "./entities/StorageContent.js";
import LoginSession from "./entities/LoginSession.js";
import NamespaceUser from "./entities/NamespaceUser.js";
import ImportTask from "./entities/ImportTask.js";
import RateLimitToken from "./entities/RateLimitToken.js";
import LogItem from "./entities/LogItem.js";
import MetricItem from "./entities/MetricItem.js";
import ServerMetric from "./entities/ServerMetric.js";
import ContainerMetric from "./entities/ContainerMetric.js";
import MetricGroup from "./entities/MetricGroup.js";
import MetricGroupUser from "./entities/MetricGroupUser.js";
import ServerCommand from "./entities/ServerCommand.js";
import BucketFolder from "./entities/BucketFolder.js";

export default class KoshDbContext extends AppDbContext {

    public accessTokens = this.model.register(AccessToken);

    public locks = this.model.register(DbLock);
    
    public buckets = this.model.register(Bucket);

    public bucketFolders = this.model.register(BucketFolder);

    public bucketFiles = this.model.register(BucketFile);

    public bucketFileVersions = this.model.register(BucketFileVersion);

    public fileBlocks = this.model.register(FileBlock);

    public fileVersionBlocks = this.model.register(FileVersionBlock);

    public loginSessions = this.model.register(LoginSession);

    public importTasks = this.model.register(ImportTask);

    public namespaces = this.model.register(Namespace);

    public metricGroups = this.model.register(MetricGroup);

    public metricGroupUsers = this.model.register(MetricGroupUser);

    public logItems = this.model.register(LogItem);

    public metricItems = this.model.register(MetricItem);

    public serverMetrics = this.model.register(ServerMetric);

    public serverCommands = this.model.register(ServerCommand);

    public containerMetrics = this.model.register(ContainerMetric);

    public namespaceContents = this.model.register(NamespaceContent);

    public namespaceStorages = this.model.register(NamespaceStorage);

    public namespaceUsers = this.model.register(NamespaceUser);

    public storageContents = this.model.register(StorageContent);

    public rateLimitTokens = this.model.register(RateLimitToken);

    public users = this.model.register(User);

}