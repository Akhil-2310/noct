import { task } from 'hardhat/config'
import { loadDeployments, printFrontendEnv, writeFrontendEnv } from './frontend-env'

task('print-frontend-env', 'Print frontend env vars from a deployment file')
	.addOptionalParam('deploymentNetwork', 'Hardhat network name', 'eth-sepolia')
	.setAction(async ({ deploymentNetwork }) => {
		const deployments = loadDeployments(deploymentNetwork)
		printFrontendEnv(deployments)
	})

task('sync-frontend-env', 'Write Noct contract addresses into frontend/.env.local')
	.addOptionalParam('deploymentNetwork', 'Hardhat network name', 'eth-sepolia')
	.setAction(async ({ deploymentNetwork }) => {
		const deployments = loadDeployments(deploymentNetwork)
		writeFrontendEnv(deployments)
	})
