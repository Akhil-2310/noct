import fs from 'fs'
import path from 'path'

const DEPLOYMENTS_DIR = path.join(__dirname, '../deployments')
const FRONTEND_ENV_PATH = path.join(__dirname, '../../frontend/.env.local')

const FRONTEND_ENV_MAP: Record<string, string> = {
	MockUSDC: 'NEXT_PUBLIC_MOCK_USDC_ADDRESS',
	NoctPayments: 'NEXT_PUBLIC_NOCT_PAYMENTS_ADDRESS',
	NoctLending: 'NEXT_PUBLIC_NOCT_LENDING_ADDRESS',
	NoctBorrowing: 'NEXT_PUBLIC_NOCT_BORROWING_ADDRESS',
	NoctRiskEngine: 'NEXT_PUBLIC_NOCT_RISK_ENGINE_ADDRESS',
	NoctInterestEngine: 'NEXT_PUBLIC_NOCT_INTEREST_ENGINE_ADDRESS',
	NoctShieldUSDC: 'NEXT_PUBLIC_NOCT_SHIELD_USDC_ADDRESS',
}

export function printFrontendEnv(deployments: Record<string, string>) {
	const lines = Object.entries(FRONTEND_ENV_MAP)
		.filter(([contractName]) => deployments[contractName])
		.map(([contractName, envKey]) => `${envKey}=${deployments[contractName]}`)

	console.log('\n--- Frontend env (copy into frontend/.env.local) ---')
	console.log(lines.join('\n'))
	console.log('NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=\n')
	return lines
}

export function writeFrontendEnv(deployments: Record<string, string>) {
	const lines = printFrontendEnv(deployments)
	const existing = fs.existsSync(FRONTEND_ENV_PATH)
		? fs.readFileSync(FRONTEND_ENV_PATH, 'utf8')
		: ''

	const preserved = existing
		.split('\n')
		.filter((line) => {
			const key = line.split('=')[0]
			return key && !Object.values(FRONTEND_ENV_MAP).includes(key)
		})
		.join('\n')
		.trim()

	const walletConnectLine = existing
		.split('\n')
		.find((line) => line.startsWith('NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID='))

	const content = [preserved, ...lines, walletConnectLine ?? 'NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=']
		.filter(Boolean)
		.join('\n')
		.concat('\n')

	fs.writeFileSync(FRONTEND_ENV_PATH, content)
	console.log(`\nWrote ${FRONTEND_ENV_PATH}`)
}

export function loadDeployments(network: string): Record<string, string> {
	const deploymentPath = path.join(DEPLOYMENTS_DIR, `${network}.json`)
	if (!fs.existsSync(deploymentPath)) {
		throw new Error(`No deployment file found at ${deploymentPath}. Run deploy-noct first.`)
	}

	return JSON.parse(fs.readFileSync(deploymentPath, 'utf8')) as Record<string, string>
}
