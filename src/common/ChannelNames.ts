
const to36 = (n) => BigInt(n).toString(36);

export const ChannelNames = {

    log({ metricGroupID, serverID = void 0, container = void 0 }) {
        let name = `logs-${to36(metricGroupID)}`;
        if(serverID) {
            name += `-${to36(serverID)}`;
        }
        if(container) {
            name += `-${to36(container)}`;
        }
        return name;
    },

    stats({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = `stats-${to36(metricGroupID)}`;
        if(serverID) {
            name += `-${to36(serverID)}`;
        }
        if(containerID) {
            name += `-${to36(containerID)}`;
        }
        return name;
    },

    command({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = `cmd-${to36(metricGroupID)}`;
        if(serverID) {
            name += `-${to36(serverID)}`;
        }
        if(containerID) {
            name += `-${to36(containerID)}`;
        }
        return name;
    },
    

};