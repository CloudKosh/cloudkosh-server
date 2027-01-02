import ContextEvents from "@entity-access/entity-access/dist/model/events/ContextEvents.js";
import User from "./entities/User.js";
import UserEvents from "./events/UserEvents.js";
import AccessToken from "./entities/AccessToken.js";
import AccessTokenEvents from "./events/AccessTokenEvents.js";
import Bucket from "./entities/Bucket.js";
import BucketEvents from "./events/BucketEvents.js";
import BucketFile from "./entities/BucketFile.js";
import BucketFileEvents from "./events/BucketFileEvents.js";
import FileBlock from "./entities/FileBlock.js";
import FileBlockEvents from "./events/FileBlockEvents.js";
import Namespace from "./entities/Namespace.js";
import NamespaceEvents from "./events/NamespaceEvents.js";
import NamespaceContent from "./entities/NamespaceContent.js";
import NamespaceContentEvents from "./events/NamespaceContentEvents.js";
import NamespaceStorage from "./entities/NamespaceStorage.js";
import NamespaceStorageEvents from "./events/NamespaceStorageEvents.js";
import StorageContent from "./entities/StorageContent.js";
import StorageContentEvents from "./events/StorageContentEvents.js";
import LoginSession from "./entities/LoginSession.js";
import LoginSessionEvents from "./events/LoginSessionEvents.js";
import ImportTask from "./entities/ImportTask.js";
import ImportTaskEvents from "./events/ImportTaskEvents.js";
import LogItem from "./entities/LogItem.js";
import LogItemEvents from "./events/LogItemEvents.js";
import MetricItem from "./entities/MetricItem.js";
import MetricItemEvents from "./events/MetricItemEvents.js";
import ServerMetric from "./entities/ServerMetric.js";
import ServerMetricEvents from "./events/ServerMetricEvents.js";
import ContainerMetric from "./entities/ContainerMetric.js";
import ContainerMetricEvents from "./events/ContainerMetricEvents.js";
import MetricGroup from "./entities/MetricGroup.js";
import MetricGroupEvents from "./events/MetricGroupEvents.js";
import MetricGroupUser from "./entities/MetricGroupUser.js";
import MetricGroupUserEvents from "./events/MetricGroupUserEvents.js";
import ServerCommand from "./entities/ServerCommand.js";
import ServerCommandEvents from "./events/ServerCommandEvents.js";
import BucketFolder from "./entities/BucketFolder.js";
import BucketFolderEvents from "./events/BucketFolderEvents.js";

export default class KoshDbContextEvents extends ContextEvents {

    constructor() {
        super();

        this.register(AccessToken, AccessTokenEvents);
        this.register(Bucket, BucketEvents);
        this.register(BucketFile, BucketFileEvents);
        this.register(BucketFolder, BucketFolderEvents);
        this.register(FileBlock, FileBlockEvents);
        this.register(LoginSession, LoginSessionEvents);
        this.register(ImportTask, ImportTaskEvents);

        this.register(MetricGroup, MetricGroupEvents);
        this.register(MetricGroupUser, MetricGroupUserEvents);
        this.register(LogItem, LogItemEvents);
        this.register(MetricItem, MetricItemEvents);
        this.register(ServerMetric, ServerMetricEvents);
        this.register(ContainerMetric, ContainerMetricEvents);
        this.register(ServerCommand, ServerCommandEvents);

        this.register(Namespace, NamespaceEvents);
        this.register(NamespaceContent, NamespaceContentEvents);
        this.register(NamespaceStorage, NamespaceStorageEvents);
        this.register(StorageContent, StorageContentEvents);
        this.register(User, UserEvents);
    }

}