import { task } from 'hardhat/config'
import { getDeployment } from './utils'

task('faucet-usdc', 'Claim test mUSDC from the on-chain faucet')
	.setAction(async (_, hre) => {
		const [signer] = await hre.ethers.getSigners()
		const usdcAddress = getDeployment(hre.network.name, 'MockUSDC')

		if (!usdcAddress) {
			throw new Error('MockUSDC not deployed on this network. Run deploy-noct first.')
		}

		const usdc = await hre.ethers.getContractAt('MockUSDC', usdcAddress)
		const tx = await usdc.connect(signer).faucet()
		await tx.wait()

		const balance = await usdc.balanceOf(signer.address)
		console.log(`Faucet claimed for ${signer.address}`)
		console.log(`mUSDC balance: ${hre.ethers.formatUnits(balance, 6)}`)
	})
