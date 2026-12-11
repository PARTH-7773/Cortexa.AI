import integrationApi from "@/features/integration/integration.api"


function useIntegration() {

    const startConnectGoogle = async () => {
        const response = await integrationApi.connectGoogle();
        if (response.status === 200 && response.data.succ) {
            return response.data
        }
        return response
    }

    const startConnectInstagram = async () => {
        const response = await integrationApi.connectInstagram();
        if (response.status === 200 && response.data.success) {
            return response.data
        }
        return response
    }

    const getAllIntegrations = async () => {
        const response = await integrationApi.fetchIntegrations();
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

    const DisconnectProvider = async (provider) => {
        const response = await integrationApi.disConnectProvider(provider);
        if (response.status === 200 && response.data.success) {
            return response.data;
        }
        return response;
    };

    const ConnectProvider = async (provider) => {
        const response = await integrationApi.connectProvider(provider)
        if (response.status === 200 && response.data.success) {
            return response.data
        } return response
    }

    return {
        startConnectGoogle,
        startConnectInstagram,
        getAllIntegrations,
        DisconnectGoogle,
        DisconnectInstagram,
        DisconnectProvider,
        ConnectProvider
    }

}

export default useIntegration