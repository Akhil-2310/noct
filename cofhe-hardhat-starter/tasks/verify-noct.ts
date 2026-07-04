import { task } from 'hardhat/config'
import { loadDeployments } from './frontend-env'

type VerifyTarget = {
	name: string
	address: string
	contract: string
	constructorArguments: unknown[]
}

task('verify-noct', 'Verify Noct contracts on Blockscout (Sepolia)')
	.addOptionalParam('deploymentNetwork', 'Hardhat network name', 'eth-sepolia')
	.addFlag('force', 'Re-verify even if already verified on Blockscout')
	.setAction(async ({ deploymentNetwork, force }, hre) => {
		const d = loadDeployments(deploymentNetwork)
		const payments = d.NoctPayments
		const usdc = d.MockUSDC
		const weth = d.NoctWETH

		const targets: VerifyTarget[] = [
			{
				name: 'MockUSDC',
				address: usdc,
				contract: 'contracts/MockUSDC.sol:MockUSDC',
				constructorArguments: [],
			},
			{
				name: 'NoctWETH',
				address: weth,
				contract: 'contracts/NoctWETH.sol:NoctWETH',
				constructorArguments: [],
			},
			{
				name: 'NoctPayments',
				address: payments,
				contract: 'contracts/NoctPayments.sol:NoctPayments',
				constructorArguments: [],
			},
			{
				name: 'NoctShield (USDC)',
				address: d.NoctShieldUSDC,
				contract: 'contracts/NoctShield.sol:NoctShield',
				constructorArguments: [usdc, weth, false, 1, payments],
			},
			{
				name: 'NoctShield (ETH)',
				address: d.NoctShieldETH,
				contract: 'contracts/NoctShield.sol:NoctShield',
				constructorArguments: [usdc, weth, true, 1_000_000_000_000n, payments],
			},
			{
				name: 'NoctRiskEngine',
				address: d.NoctRiskEngine,
				contract: 'contracts/NoctRiskEngine.sol:NoctRiskEngine',
				constructorArguments: [],
			},
			{
				name: 'NoctInterestEngine',
				address: d.NoctInterestEngine,
				contract: 'contracts/NoctInterestEngine.sol:NoctInterestEngine',
				constructorArguments: [],
			},
			{
				name: 'NoctLending',
				address: d.NoctLending,
				contract: 'contracts/NoctLending.sol:NoctLending',
				constructorArguments: [payments],
			},
			{
				name: 'NoctBorrowing',
				address: d.NoctBorrowing,
				contract: 'contracts/NoctBorrowing.sol:NoctBorrowing',
				constructorArguments: [payments, d.NoctLending, d.NoctRiskEngine],
			},
		]

		console.log(`Verifying ${targets.length} contracts on Blockscout (${deploymentNetwork})…`)

		for (const target of targets) {
			console.log(`\n→ ${target.name} (${target.address})`)
			await hre.run('verify:blockscout', {
				address: target.address,
				contract: target.contract,
				constructorArguments: target.constructorArguments,
				force,
			})
		}

		console.log('\nAll Noct contracts submitted to Blockscout.')
		console.log('Browse: https://eth-sepolia.blockscout.com/')
	})
