--!strict
-- Network: single place that creates/gets remotes. The server NEVER trusts payloads from the client.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Network = {}

local function getFolder(): Folder
	local f = ReplicatedStorage:FindFirstChild("TypeAnythingRemotes")
	if f then
		return f :: Folder
	end
	assert(RunService:IsServer(), "Remotes folder must be created by the server before clients run")
	local nf = Instance.new("Folder")
	nf.Name = "TypeAnythingRemotes"
	nf.Parent = ReplicatedStorage
	return nf
end

function Network.remote(name: string): RemoteEvent
	local folder = getFolder()
	local existing = folder:FindFirstChild(name)
	if existing then
		return existing :: RemoteEvent
	end
	if RunService:IsServer() then
		local r = Instance.new("RemoteEvent")
		r.Name = name
		r.Parent = folder
		return r
	end
	return folder:WaitForChild(name) :: RemoteEvent
end

return Network
