import { task } from 'hardhat/config'
import { saveDeployment } from './utils'
import { printFrontendEnv, writeFrontendEnv } from './frontend-env'

const LOCAL_NETWORKS = new Set(['hardhat', 'localhost', 'localcofhe'])

task('deploy-noct', 'Deploy the Noct protocol contracts')
	.addFlag('syncFrontend', 'Write addresses to frontend/.env.local after deploy')
	.setAction(async ({ syncFrontend }, hre) => {
		const networkName = hre.network.name

		if (!LOCAL_NETWORKS.has(networkName) && !process.env.PRIVATE_KEY) {
			throw new Error(
				'PRIVATE_KEY is required for testnet/mainnet deploys. Add it to cofhe-hardhat-starter/.env',
			)
		}

		const [deployer] = await hre.ethers.getSigners()
		if (!deployer) {
			throw new Error('No deployer account available. Check PRIVATE_KEY in .env')
		}

		console.log('Network:', networkName)
		console.log('Deploying Noct with account:', deployer.address)

		const balance = await hre.ethers.provider.getBalance(deployer.address)
		console.log('Deployer balance:', hre.ethers.formatEther(balance), 'ETH')

		if (!LOCAL_NETWORKS.has(networkName) && balance === 0n) {
			throw new Error('Deployer has zero ETH. Fund the wallet with Sepolia ETH before deploying.')
		}

		const MockUSDC = await hre.ethers.getContractFactory('MockUSDC')
		const NoctWETH = await hre.ethers.getContractFactory('NoctWETH')
		const NoctPayments = await hre.ethers.getContractFactory('NoctPayments')
		const NoctShield = await hre.ethers.getContractFactory('NoctShield')
		const NoctRiskEngine = await hre.ethers.getContractFactory('NoctRiskEngine')
		const NoctInterestEngine = await hre.ethers.getContractFactory('NoctInterestEngine')
		const NoctLending = await hre.ethers.getContractFactory('NoctLending')
		const NoctBorrowing = await hre.ethers.getContractFactory('NoctBorrowing')

		const usdc = await MockUSDC.deploy()
		await usdc.waitForDeployment()
		const usdcAddress = await usdc.getAddress()
		console.log('MockUSDC deployed to:', usdcAddress)

		const weth = await NoctWETH.deploy()
		await weth.waitForDeployment()
		const wethAddress = await weth.getAddress()
		console.log('NoctWETH deployed to:', wethAddress)

		const payments = await NoctPayments.deploy()
		await payments.waitForDeployment()
		const paymentsAddress = await payments.getAddress()
		console.log('NoctPayments deployed to:', paymentsAddress)

		const usdcRate = 1n
		const ethRate = 10n ** 12n

		const usdcShield = await NoctShield.deploy(usdcAddress, wethAddress, false, usdcRate, paymentsAddress)
		await usdcShield.waitForDeployment()
		const usdcShieldAddress = await usdcShield.getAddress()
		console.log('NoctShield (USDC) deployed to:', usdcShieldAddress)

		const ethShield = await NoctShield.deploy(usdcAddress, wethAddress, true, ethRate, paymentsAddress)
		await ethShield.waitForDeployment()
		const ethShieldAddress = await ethShield.getAddress()
		console.log('NoctShield (ETH) deployed to:', ethShieldAddress)

		await (await payments.registerShield(0, usdcShieldAddress)).wait()
		await (await payments.registerShield(1, ethShieldAddress)).wait()

		const riskEngine = await NoctRiskEngine.deploy()
		await riskEngine.waitForDeployment()
		const riskEngineAddress = await riskEngine.getAddress()
		console.log('NoctRiskEngine deployed to:', riskEngineAddress)

		const interestEngine = await NoctInterestEngine.deploy()
		await interestEngine.waitForDeployment()
		const interestEngineAddress = await interestEngine.getAddress()
		console.log('NoctInterestEngine deployed to:', interestEngineAddress)

		const lending = await NoctLending.deploy(paymentsAddress)
		await lending.waitForDeployment()
		const lendingAddress = await lending.getAddress()
		console.log('NoctLending deployed to:', lendingAddress)

		const borrowing = await NoctBorrowing.deploy(paymentsAddress, lendingAddress, riskEngineAddress)
		await borrowing.waitForDeployment()
		const borrowingAddress = await borrowing.getAddress()
		console.log('NoctBorrowing deployed to:', borrowingAddress)

		await (await payments.setAuthorizedModule(lendingAddress, true)).wait()
		await (await payments.setAuthorizedModule(borrowingAddress, true)).wait()
		await (await lending.setBorrowingModule(borrowingAddress)).wait()
		await (await lending.setInterestEngine(interestEngineAddress)).wait()
		await (await borrowing.setInterestEngine(interestEngineAddress)).wait()
		await (await riskEngine.setAuthorizedCaller(borrowingAddress, true)).wait()
		await (await interestEngine.setAuthorizedCaller(lendingAddress, true)).wait()
		await (await interestEngine.setAuthorizedCaller(borrowingAddress, true)).wait()

		if (!LOCAL_NETWORKS.has(networkName)) {
			const testUsdc = 1_000_000n * 10n ** 6n
			await (await usdc.mint(deployer.address, testUsdc)).wait()
			console.log(`Minted ${testUsdc / 10n ** 6n} mUSDC to deployer for testing`)
		}

		console.log('Noct modules wired successfully')

		const deployments: Record<string, string> = {
			MockUSDC: usdcAddress,
			NoctWETH: wethAddress,
			NoctPayments: paymentsAddress,
			NoctShieldUSDC: usdcShieldAddress,
			NoctShieldETH: ethShieldAddress,
			NoctRiskEngine: riskEngineAddress,
			NoctInterestEngine: interestEngineAddress,
			NoctLending: lendingAddress,
			NoctBorrowing: borrowingAddress,
		}

		for (const [contractName, address] of Object.entries(deployments)) {
			saveDeployment(networkName, contractName, address)
		}

		if (syncFrontend) {
			writeFrontendEnv(deployments)
		} else {
			printFrontendEnv(deployments)
		}
	})
