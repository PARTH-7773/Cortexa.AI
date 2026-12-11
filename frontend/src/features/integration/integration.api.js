import api from "@/api/axios";

const connectGoogle = async () => {
    return await api.get('/integrations/google/connect');
}

const connectInstagram = async () => {
    return await api.get('/integrations/instagram/connect')
}

const disConnectGoogle = async () => {
    return await api.get('/integrations/google/disconnect')
}

const disConnectInstagram = async () => {
    return await api.get('/integrations/instagram/disconnect')
}

const disConnectProvider = async (provider) => {
    const endpoint = `/integrations/${provider}/disconnect`;
    return await api.get(endpoint);
}

const connectProvider = async(provider)=>{
    const endPoint = `/integrations/${provider}/connect`
    return await api.get(endPoint)
}

const fetchIntegrations = async () => {
    return await api.get("/integrations/all")
}

export default {
    connectGoogle,
    connectInstagram,
    disConnectGoogle,
    disConnectInstagram,
    fetchIntegrations,
    connectProvider,
    disConnectProvider
}