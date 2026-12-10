import integrationApi from "@/features/integration/integration.api"


function useIntegration() {

    const getConnectGoogle = async () => {
        const response = await integrationApi.connectGoogle();
        if (response.status === 200 && response.data.succ) {
            return response.data
        }
        return response
    }

    const getConnectInstagram = async () => {
        const response = await integrationApi.connectInstagram();
        if (response.status === 200 && response.data.success) {
            return response.data
        }
        return response
    }

    const getAllIntegrations = async () => {
        const response = await integrationApi.getIntegrations();
        if (response.status === 200 && response.data.success) {
            return response.data;
        }
        return response
    };

    const DisconnectGoogle = async () => {
        const response = await integrationApi.disConnectGoogle();
        if (response.status === 200 && response.data.success) {
            return response.data;
        }
        return response;
    };

    const DisconnectInstagram = async () => {
        const response = await integrationApi.disConnectInstagram();
        if (response.status === 200 && response.data.success) {
            return response.data;
        } return response;
    }

    return {
        getConnectGoogle,
        getConnectInstagram,
        getAllIntegrations,
        DisconnectGoogle,
        DisconnectInstagram
    }

}

export default useIntegration